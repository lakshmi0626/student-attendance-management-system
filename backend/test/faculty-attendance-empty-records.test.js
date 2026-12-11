const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const express = require('express');
const jwt = require('jsonwebtoken');
process.env.JWT_SECRET = 'test-secret-with-at-least-thirty-two-chars';
const dbPath = require.resolve('../src/db');
let queryHandler = async () => [[]];
require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true, exports: {
  query: async (sql, params = []) => queryHandler(sql, params),
  getConnection: async () => ({ beginTransaction: async()=>{}, query: async()=>[[]], commit:async()=>{}, rollback:async()=>{}, release:()=>{} })
}};
const routes = require('../src/routes');
function call(method, path, role, userId = 17, body) {
  const app = express(); app.use('/api', routes);
  const token = jwt.sign({ id: userId, role }, process.env.JWT_SECRET);
  return new Promise((resolve, reject) => {
    const req = new EventEmitter();
    Object.assign(req, { method, url: path, originalUrl: path, headers: { authorization: `Bearer ${token}` } });
    if (body !== undefined) { req.body = body; req._body = true; }
    const chunks=[]; const res=new EventEmitter(); res.statusCode=200; res.locals={};
    res.setHeader=()=>{}; res.getHeader=()=>undefined; res.removeHeader=()=>{};
    res.status=n=>(res.statusCode=n,res); res.writeHead=n=>(res.statusCode=n,res);
    res.write=x=>(chunks.push(Buffer.from(String(x))),true);
    res.end=x=>{if(x)res.write(x);let data=Buffer.concat(chunks).toString();try{data=JSON.parse(data)}catch{}resolve({status:res.statusCode,body:data})};
    res.json=x=>(res.end(JSON.stringify(x)),res);
    app.handle(req,res,e=>e?reject(e):resolve({status:404,body:null}));
  });
}

describe('faculty attendance payload',()=>{it('rejects an empty records array before database access',async()=>{let queried=false;queryHandler=async()=>{queried=true;return [[]]};const r=await call('POST','/api/faculty/attendance','FACULTY',8,{class_id:1,subject_id:2,session_date:'2026-12-10',records:[]});assert.equal(r.status,400);assert.equal(queried,false);});});
