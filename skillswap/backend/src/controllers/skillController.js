const { getStore } = require('../config/db');
const { logActivity } = require('../config/sqlite');
const { newId, now, publicUser, norm } = require('../utils/helpers');

const PROFICIENCIES = ['Beginner', 'Intermediate', 'Advanced', 'Expert'];
const CATEGORIES = ['Programming', 'Design', 'Creative', 'Music', 'Communication', 'Languages', 'Academics', 'Other'];

function cleanSkillBody(body) {
  const { name, category, type, proficiency = 'Intermediate', description = '' } = body;
  if (!['teach', 'learn'].includes(type)) return { error: "type must be 'teach' or 'learn'" };
  if (!String(name || '').trim()) return { error: 'Skill name is required' };
  if (String(name).trim().length > 60) return { error: 'Skill name is too long (max 60 characters)' };
  if (!CATEGORIES.includes(String(category || '').trim())) return { error: `category must be one of ${CATEGORIES.join(', ')}` };
  if (!PROFICIENCIES.includes(proficiency)) return { error: `proficiency must be one of ${PROFICIENCIES.join(', ')}` };
  if (String(description || '').trim().length > 300) return { error: 'Description is too long (max 300 characters)' };
  return {
    value: {
      name: String(name).trim(), category: String(category).trim(), type,
      proficiency, description: String(description).trim(),
    },
  };
}

async function createSkill(req, res) {
  if (req.user.role === 'admin') return res.status(403).json({ error: 'Administrators do not list skills' });
  const { value, error } = cleanSkillBody(req.body);
  if (error) return res.status(400).json({ error });
  const store = getStore();
  const mine = (await store.skills.all()).filter((s) => s.userId === req.user._id);
  if (mine.some((s) => s.type === value.type && norm(s.name) === norm(value.name))) {
    return res.status(409).json({ error: `You already listed '${value.name}' under ${value.type}` });
  }
  const skill = await store.skills.insert({
    _id: newId(), userId: req.user._id, ...value, createdAt: now(), updatedAt: now(),
  });
  logActivity(req.user, 'SKILL_CREATE', `${value.type}: ${value.name}`);
  res.status(201).json({ skill });
}

async function mySkills(req, res) {
  const skills = (await getStore().skills.all())
    .filter((s) => s.userId === req.user._id)
    .sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name) : a.type === 'teach' ? -1 : 1));
  res.json({ skills });
}

async function updateSkill(req, res) {
  const store = getStore();
  const skill = await store.skills.getById(req.params.id);
  if (!skill) return res.status(404).json({ error: 'Skill not found' });
  if (skill.userId !== req.user._id) return res.status(403).json({ error: 'You can only edit your own skills' });
  const { value, error } = cleanSkillBody({ ...skill, ...req.body });
  if (error) return res.status(400).json({ error });
  const mine = (await store.skills.all()).filter((x) => x.userId === req.user._id && x._id !== skill._id);
  if (mine.some((x) => x.type === value.type && norm(x.name) === norm(value.name))) {
    return res.status(409).json({ error: `You already listed '${value.name}' under ${value.type}` });
  }
  const updated = await store.skills.update(skill._id, value);
  logActivity(req.user, 'SKILL_UPDATE', `${value.type}: ${value.name}`);
  res.json({ skill: updated });
}

async function deleteSkill(req, res) {
  const store = getStore();
  const skill = await store.skills.getById(req.params.id);
  if (!skill) return res.status(404).json({ error: 'Skill not found' });
  if (skill.userId !== req.user._id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'You can only delete your own skills' });
  }
  await store.skills.remove(skill._id);
  logActivity(req.user, 'SKILL_DELETE', skill.name);
  res.json({ ok: true });
}

// Explore: search teach-skills of other students.
// Case-insensitive name search + category/proficiency filters (per case study).
async function searchSkills(req, res) {
  const { q = '', category = '', proficiency = '' } = req.query;
  const store = getStore();
  const [skills, users] = await Promise.all([store.skills.all(), store.users.all()]);
  const userById = Object.fromEntries(users.map((u) => [u._id, u]));
  const results = skills
    .filter((s) => s.type === 'teach' && s.userId !== req.user._id && userById[s.userId] && userById[s.userId].role !== 'admin')
    .filter((s) => !q || norm(s.name).includes(norm(q)) || norm(s.description).includes(norm(q)))
    .filter((s) => !category || norm(s.category) === norm(category))
    .filter((s) => !proficiency || s.proficiency === proficiency)
    .map((s) => ({ ...s, owner: publicUser(userById[s.userId]) }))
    .filter((s) => s.owner)
    .sort((a, b) => a.name.localeCompare(b.name) || a.owner.name.localeCompare(b.owner.name));
  res.json({ results });
}

// Mutual matching: partners who teach something I want to learn
// AND want to learn something I teach.
async function matches(req, res) {
  const store = getStore();
  const [skills, users] = await Promise.all([store.skills.all(), store.users.all()]);
  const mine = skills.filter((s) => s.userId === req.user._id);
  const myTeach = mine.filter((s) => s.type === 'teach').map((s) => norm(s.name));
  const myLearn = mine.filter((s) => s.type === 'learn').map((s) => norm(s.name));

  const result = [];
  for (const other of users) {
    if (other._id === req.user._id || other.role === 'admin') continue;
    const theirs = skills.filter((s) => s.userId === other._id);
    const theyTeachMe = theirs.filter((s) => s.type === 'teach' && myLearn.includes(norm(s.name)));
    const iTeachThem = theirs.filter((s) => s.type === 'learn' && myTeach.includes(norm(s.name)));
    if (theyTeachMe.length && iTeachThem.length) {
      result.push({
        user: publicUser(other),
        theyCanTeachYou: theyTeachMe.map((s) => s.name),
        youCanTeachThem: iTeachThem.map((s) => s.name),
        mutual: true,
      });
    }
  }
  res.json({ matches: result });
}

module.exports = { createSkill, mySkills, updateSkill, deleteSkill, searchSkills, matches };
