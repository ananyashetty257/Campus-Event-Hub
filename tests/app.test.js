'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const request=require('supertest');
const {newDb}=require('pg-mem');
const {createApp,initializeDatabase,validateEvent}=require('../src/server');

test('Campus Event Hub event, registration, admin and metrics flows',async t=>{
 const db=newDb({autoCreateForeignKeyIndices:true});
 const pg=db.adapters.createPg();
 const pool=new pg.Pool();
 await initializeDatabase(pool);
 const app=createApp(pool);
 let response;
 try { response=await request(app).get('/api/events'); }
 catch(e){await pool.end();if(e.code==='EPERM'||/operation not permitted/i.test(e.message))return t.skip('This environment blocks local HTTP listeners; run npm test on your Mac or in GitHub Actions.');throw e}
 assert.equal(response.status,200);
 assert.equal(response.body.items.length,6);
 response=await request(app).get('/');assert.equal(response.status,200);assert.match(response.text,/Campus Event Hub/);
 response=await request(app).get('/api/events');assert.equal(response.status,200);
 const event=response.body.items[0];
 response=await request(app).post(`/api/events/${event.id}/register`).send({studentName:'Asha Student',studentEmail:'asha@example.edu'});
 assert.equal(response.status,201);
 assert.equal(response.body.registration.eventTitle,event.title);
 response=await request(app).post(`/api/events/${event.id}/register`).send({studentName:'Asha Student',studentEmail:'ASHA@example.edu'});
 assert.equal(response.status,409);
 response=await request(app).get('/api/registrations').query({studentEmail:'asha@example.edu'});
 assert.equal(response.status,200);assert.equal(response.body.items.length,1);
 response=await request(app).get('/api/metrics-summary');assert.equal(response.body.registrations,1);
 const future=new Date(Date.now()+30*86400000).toISOString();
 response=await request(app).post('/api/events').send({title:'Campus Open House',category:'Community',description:'Meet student groups and explore campus projects.',venue:'Main Quad',startsAt:future,capacity:75});
 assert.equal(response.status,201);const createdId=response.body.item.id;
 response=await request(app).put(`/api/events/${createdId}`).send({title:'Campus Welcome Open House',category:'Community',description:'Meet student groups and explore campus projects.',venue:'Main Quad',startsAt:future,capacity:90});
 assert.equal(response.status,200);assert.equal(response.body.item.capacity,90);
 response=await request(app).put(`/api/events/${createdId}`).send({title:'Campus Welcome Open House',category:'Community',description:'Meet student groups and explore campus projects.',venue:'Main Quad',startsAt:future,capacity:0});assert.equal(response.status,400);
 response=await request(app).delete(`/api/events/${createdId}`);assert.equal(response.status,200);
 response=await request(app).get('/healthz');assert.equal(response.body.status,'ok');
 response=await request(app).get('/readyz');assert.equal(response.body.status,'ready');
 response=await request(app).get('/metrics');assert.equal(response.status,200);assert.match(response.text,/campus_http_requests_total/);assert.match(response.text,/campus_http_request_duration_seconds/);
 await pool.end();
});
test('event input validation rejects invalid values',()=>{
 assert.match(validateEvent({}).error,/title/);
 const good={title:'Community Picnic',category:'Community',description:'Bring a blanket and meet your neighbors.',venue:'West Lawn',startsAt:new Date(Date.now()+86400000).toISOString(),capacity:80};
 assert.equal(validateEvent(good).value.capacity,80);
 assert.match(validateEvent({...good,capacity:0}).error,/Capacity/);
 assert.match(validateEvent({...good,category:'Unknown'}).error,/category/);
});
