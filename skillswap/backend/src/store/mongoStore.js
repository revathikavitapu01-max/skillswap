// Real MongoDB store via Mongoose — active when MONGODB_URI is set.
const models = require('../models/schemas');

function repo(Model) {
  const plain = (doc) => (doc ? doc.toObject() : null);
  return {
    async all() { return (await Model.find().lean()).map((d) => ({ ...d })); },
    async getById(id) { return plain(await Model.findById(id)); },
    async insert(doc) { return plain(await Model.create(doc)); },
    async update(id, patch) {
      return plain(await Model.findByIdAndUpdate(id, patch, { new: true, runValidators: true }));
    },
    async remove(id) { return !!(await Model.findByIdAndDelete(id)); },
  };
}

module.exports = {
  mode: 'mongodb (Mongoose)',
  users: repo(models.User),
  skills: repo(models.Skill),
  requests: repo(models.ExchangeRequest),
  sessions: repo(models.Session),
  reviews: repo(models.Review),
  notifications: repo(models.Notification),
  messages: repo(models.Message),
};
