const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

async function load(status) {
  const elements = Object.fromEntries(['session-status', 'session-login', 'session-retry'].map(id => [id, { textContent: '', hidden: true }]));
  let configuration;
  const requests = [];
  const context = {
    window: { CommonGroundForms: () => ({}) }, document: { getElementById: id => elements[id] }, AbortSignal,
    fetch: async (url, options) => { requests.push({ url, options }); return { status, ok: status === 200 }; },
    SwaggerUIBundle: options => { configuration = options; return {}; },
  };
  vm.runInNewContext(readFileSync(join(__dirname, '../static/init.js'), 'utf8'), context);
  await context.window.onload();
  return { elements, configuration, requests };
}

test('Google session authorizes Try it out without exposing a token input', async () => {
  const { elements, configuration, requests } = await load(200);
  assert.equal(requests[0]?.url, '/api/v1/session');
  assert.equal(requests[0]?.options.credentials, 'same-origin');
  assert.match(elements['session-status'].textContent, /automatically/);
  assert.equal(configuration.withCredentials, true);
  assert.equal(configuration.persistAuthorization, false);
  assert.equal(configuration.filter, true);
  const components = configuration.plugins[0]().components;
  assert.equal(components.authorizeBtn(), null);
  assert.equal(components.authorizeOperationBtn(), null);
  assert.equal(components.authorizationPopup(), null);
  assert.equal(elements['session-login'].hidden, true);
});

test('expired session offers Google sign-in and does not enable API testing', async () => {
  const { elements, configuration } = await load(401);
  assert.equal(configuration, undefined);
  assert.equal(elements['session-login'].hidden, false);
  assert.match(elements['session-status'].textContent, /expired/);
});

test('unavailable API keeps documentation readable with testing disabled', async () => {
  const { elements, configuration } = await load(503);
  assert.equal(configuration?.url, '/openapi.json');
  assert.equal(configuration.supportedSubmitMethods.length, 0);
  assert.equal(elements['session-retry'].hidden, false);
  assert.match(elements['session-status'].textContent, /could not be checked/);
});

test('expiry during testing requests sign-in without replaying the operation', async () => {
  const { elements, configuration, requests } = await load(200);
  const response = { status: 401 };
  assert.equal(configuration.responseInterceptor(response), response);
  assert.equal(elements['session-login'].hidden, false);
  assert.match(elements['session-status'].textContent, /expired/);
  assert.equal(requests.length, 1);
});
