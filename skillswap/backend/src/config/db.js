// Chooses the data store:
//  - MONGODB_URI set  -> real MongoDB through Mongoose
//  - otherwise        -> JSON file store (zero-setup demo mode)
const mongoose = require('mongoose');

let store = null;

async function initStore() {
  const uri = process.env.MONGODB_URI;
  if (uri) {
    await mongoose.connect(uri);
    store = require('../store/mongoStore');
    console.log('[db] Connected to MongoDB via Mongoose');
  } else {
    store = require('../store/jsonStore');
    console.log('[db] MONGODB_URI not set — using JSON file store (backend/data/db.json) for demo');
  }
  return store;
}

function getStore() {
  if (!store) throw new Error('Store not initialised — call initStore() first');
  return store;
}

module.exports = { initStore, getStore };
