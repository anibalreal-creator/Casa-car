import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validateVehicleRequest, matchBusinessVehicles, VEHICLE_REQUEST_TYPE, VEHICLE_REQUEST_SOURCE } from '../lib/businessVehicleMatches.mjs';

const now = Date.parse('2026-12-30T20:00:00Z');
const body = { brand:'Toyota', model:'Corolla', state:'Santa Fe', city:'Santo Tomé', minYear:'2020', maxYear:'2024', maxKm:'80000', currency:'USD', maxPrice:'18000', contact_name:'Comprador de prueba', contact_phone:'+1 202 555 0108', shareContact:true };
const valid = validateVehicleRequest(body, new Date(now));
const request = { id:'test-request', request_type:VEHICLE_REQUEST_TYPE, source:VEHICLE_REQUEST_SOURCE, category:'Autos', operation:'Compra', status:'nuevo', created_at:new Date(now-1000).toISOString(), budget_currency:valid.currency,budget_max:valid.maxPrice,details:JSON.stringify({...valid.criteria,cancelHash:'not-visible'}),contact_name:valid.name,contact_phone:valid.phone };
const listing = {id:'test-listing',title:'Toyota Corolla',category:'Auto',listing_type:'venta',status:'active',country:'Argentina',state:'Santa Fe',city:'Santo Tome',currency:'USD',price:17000,price_on_request:false,expires_at:new Date(now+86400000).toISOString(),specs_json:{brand:'Toyota',model:'Corolla',year:'2022',km:'65000',plan_ahorro:'No'}};
const matches = (r=request,l=listing) => matchBusinessVehicles([r],[l],now);
const changeCriteria = (changes) => ({...request,details:JSON.stringify({...valid.criteria,...changes})});
test('validates criteria, normalizes contact and requires explicit consent',() => {
  assert.equal(valid.maxPrice,18000); assert.equal(valid.phone,'12025550108');
  assert.equal(validateVehicleRequest({...body,shareContact:'true'},new Date(now)).criteria.shareContact,false);
  for (const bad of [{brand:''},{maxPrice:'1e5'},{maxKm:'-1'},{minYear:'2025',maxYear:'2024'},{contact_phone:'123'},{contact_phone:'',contact_email:'bad'}]) assert.throws(()=>validateVehicleRequest({...body,...bad},new Date(now)));
});
test('returns a compatible match, never the private cancellation code',() => {
  const [match] = matches(); assert.equal(match.listingId,'test-listing'); assert.equal(match.phone,'12025550108'); assert.equal('cancelHash' in match,false); assert.equal('details' in match,false);
});
test('rejects unconsented, malformed, expired, cancelled and forged-source requests',() => {
  for (const row of [changeCriteria({shareContact:false}),{...request,details:'bad json'},{...request,created_at:new Date(now-14*86400000).toISOString()},{...request,status:'cancelado'},{...request,source:'web'},{...request,request_type:'pedido_personalizado'},{...request,contact_phone:''}]) assert.equal(matches(row).length,0);
});
test('strict budget, currency, location, year, mileage, model and active inventory',() => {
  for (const row of [{...listing,price:18001},{...listing,currency:'ARS'},{...listing,price_on_request:true},{...listing,city:'Santa Fe'},{...listing,state:'Córdoba'},{...listing,country:'Uruguay'},{...listing,status:'inactive'},{...listing,category:'Propiedad'},{...listing,listing_type:'alquiler'},{...listing,expires_at:new Date(now-1).toISOString()},...([{model:'Corolla Cross'},{year:'2019'},{year:'2025'},{km:'81000'},{km:''},{plan_ahorro:'Sí'},{availability_status:'Reservado'}].map(s=>({...listing,specs_json:{...listing.specs_json,...s}})))]) assert.equal(matches(request,row).length,0);
});
test('honors fuel, transmission and financing only when requested',() => {
  const r = changeCriteria({fuel:'Nafta',transmission:'Automática',financing:'Toma permuta'});
  assert.equal(matches(r).length,0);
  assert.equal(matches(r,{...listing,specs_json:{...listing.specs_json,fuel:'Nafta',transmission:'Automática',financing:'Toma permuta'}}).length,1);
});
