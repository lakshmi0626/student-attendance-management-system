const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const express = require('express');
const jwt = require('jsonwebtoken');
process.env.JWT_SECRET='test-secret-with-at-least-thirty-two-chars';
const dbPath=require.resolve('../src/db');
require.cache[dbPath]={id:dbPath,filename:dbPath,loaded:true,exports:{query:async()=>[[]]}};
const routes=require('../src/routes');
function post(body){
 const app=express();app.use(express.json());app.use('/api',routes);const token=jwt.sign({id:4,role:'FACULTY'},process.env.JWT_SECRET);
 return new Promise((resolve,reject)=>{const req=new EventEmitter();Object.assign(req,{method:'POST',url:'/api/faculty/attendance',originalUrl:'/api/faculty/attendance',headers:{authorization:`Bearer ${token}`},body,_body:true});
 const chunks=[];const res=new EventEmitter();res.statusCode=200;res.locals={};res.setHeader=()=>{};res.getHeader=()=>undefined;res.removeHeader=()=>{};res.status=n=>(res.statusCode=n,res);res.writeHead=n=>(res.statusCode=n,res);res.write=x=>(chunks.push(Buffer.from(String(x))),true);
 res.end=x=>{if(x)res.write(x);let b=Buffer.concat(chunks).toString();try{b=JSON.parse(b)}catch{}resolve({status:res.statusCode,body:b})};res.json=x=>(res.end(JSON.stringify(x)),res);app.handle(req,res,e=>e?reject(e):resolve({status:404}));});
}
describe('faculty attendance payload validation',()=>{
 it('rejects impossible calendar dates',async()=>{const r=await post({class_id:1,subject_id:1,session_date:'2026-02-30',records:[{student_id:1,status:'PRESENT'}]});assert.equal(r.status,400);});
 it('rejects an empty attendance roster',async()=>{const r=await post({class_id:1,subject_id:1,session_date:'2026-12-11',records:[]});assert.equal(r.status,400);});
 it('rejects unsupported attendance statuses before database writes',async()=>{const r=await post({class_id:1,subject_id:1,session_date:'2026-12-11',records:'invalid'});assert.equal(r.status,400);});
});