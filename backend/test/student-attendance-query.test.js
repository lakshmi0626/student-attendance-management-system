const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const express = require('express');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = 'test-secret-with-at-least-thirty-two-chars';
const dbPath = require.resolve('../src/db');
require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true, exports: { query: async () => [[]] } };
const routes = require('../src/routes');
function get(url) {
  const app = express(); app.use('/api', routes);
  const token = jwt.sign({ id: 9, role: 'STUDENT' }, process.env.JWT_SECRET);
  return new Promise((resolve, reject) => {
    const req = new EventEmitter(); Object.assign(req, { method: 'GET', url, originalUrl: url, headers: { authorization: `Bearer ${token}` } });
    const chunks=[]; const res=new EventEmitter(); res.statusCode=200; res.locals={}; res.setHeader=()=>{}; res.getHeader=()=>undefined; res.removeHeader=()=>{};
    res.status=n=>(res.statusCode=n,res); res.writeHead=n=>(res.statusCode=n,res); res.write=x=>(chunks.push(Buffer.from(String(x))),true);
    res.end=x=>{if(x)res.write(x);let b=Buffer.concat(chunks).toString();try{b=JSON.parse(b)}catch{}resolve({status:res.statusCode,body:b})};
    res.json=x=>(res.end(JSON.stringify(x)),res); app.handle(req,res,e=>e?reject(e):resolve({status:404}));
  });
}
describe('student attendance filters', () => {
  it('rejects malformed month filters', async () => {
    const r=await get('/api/student/attendance?month=2026-2');
    assert.equal(r.status,400); assert.match(r.body.message,/YYYY-MM/);
  });
  it('rejects unsupported attendance status filters', async () => {
    const r=await get('/api/student/attendance?status=UNKNOWN');
    assert.equal(r.status,400); assert.match(r.body.message,/status/);
  });
});