const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join, resolve } = require('node:path');
const vm = require('node:vm');
const mobile = resolve(__dirname, '../../../../../apps/mobile');
const React = require(require.resolve('react', { paths: [mobile] }));
const { create, act } = require(require.resolve('react-test-renderer', { paths: [mobile] }));
global.IS_REACT_ACT_ENVIRONMENT = true;
const context = { window: {} };
vm.runInNewContext(readFileSync(join(__dirname, '../static/forms.js'), 'utf8'), context);

async function mount(schema, extra = {}) {
  const values = [];
  const system = { React, specSelectors: { specJson: () => ({ components: { schemas: extra.schemas || {} } }) } };
  const plugin = context.window.CommonGroundForms(system);
  const Body = plugin.wrapComponents.RequestBody(() => React.createElement('p', null, 'Raw editor'), system);
  const props = { requestBody: { content: { 'application/json': { schema } } }, contentType: 'application/json', requestBodyValue: '', isExecute: true, onChange: value => values.push(JSON.parse(value)), ...extra };
  let tree;
  await act(async () => { tree = create(React.createElement(Body, props)); });
  const change = async (name, value, checked) => {
    await act(async () => { tree.root.findByProps({ name }).props.onChange({ target: { value, checked } }); });
  };
  return { tree, values, change, Body, props };
}

test('message fields serialize quotes, newlines and unicode without a JSON editor', async () => {
  const { tree, values, change } = await mount({ type: 'object', required: ['subject', 'body'], properties: { subject: { type: 'string' }, body: { type: 'string' } } });
  await change('subject', 'A "quoted" subject');
  await change('body', 'Pack the hat.\nThank you 🙂');
  assert.deepEqual(values.at(-1), { subject: 'A "quoted" subject', body: 'Pack the hat.\nThank you 🙂' });
  assert.match(JSON.stringify(tree.toJSON()), /Message/);
  assert.equal(tree.root.findAllByType('textarea').length, 1);
});

test('numbers, booleans and referenced enums retain JSON types', async () => {
  const { values, change } = await mount({ type: 'object', properties: { confirmed: { type: 'boolean' }, expectedVersion: { type: 'integer', minimum: 1 }, decision: { $ref: '#/components/schemas/Decision' } } }, { schemas: { Decision: { type: 'string', enum: ['agreed', 'declined'] } } });
  await change('confirmed', '', true);
  await change('expectedVersion', '3');
  await change('decision', 'agreed');
  assert.deepEqual(values.at(-1), { confirmed: true, expectedVersion: 3, decision: 'agreed' });
});

test('optional nested objects and array items are assembled from fields', async () => {
  const { tree, values, change } = await mount({ type: 'object', properties: { rules: { type: 'object', properties: { overrides: { type: 'array', items: { type: 'object', properties: { date: { type: 'string', format: 'date' } } } } } } } });
  assert.deepEqual(values.at(-1), {});
  await change('include-rules', '', true);
  await act(async () => { tree.root.findByProps({ 'aria-label': 'Add Overrides item' }).props.onClick(); });
  await change('rules.overrides.0.date', '2026-12-15');
  assert.deepEqual(values.at(-1), { rules: { overrides: [{ date: '2026-12-15' }] } });
  await act(async () => { tree.root.findByProps({ 'aria-label': 'Remove Overrides item 1' }).props.onClick(); });
  assert.deepEqual(values.at(-1), { rules: { overrides: [] } });
  await change('include-rules', '', false);
  assert.deepEqual(values.at(-1), {});
});

test('preview is disabled until Try it out and never submits placeholder strings', async () => {
  const { tree, values } = await mount({ type: 'object', required: ['body'], properties: { body: { type: 'string' } } }, { isExecute: false, requestBodyValue: '{"body":"string"}' });
  assert.equal(tree.root.findByType('fieldset').props.disabled, true);
  assert.equal(values.length, 0);
  assert.equal(tree.root.findByProps({ name: 'body' }).props.value, '');
});

test('Swagger state feedback retains entered text and reset clears it', async () => {
  const system = { React, specSelectors: { specJson: () => ({}) } };
  const Body = context.window.CommonGroundForms(system).wrapComponents.RequestBody(() => null, system);
  let reset;
  const submitted = [];
  function SwaggerState() {
    const [state, setState] = React.useState({ body: '{"body":"string"}', edited: false });
    reset = () => setState({ body: '{"body":"string"}', edited: false });
    return React.createElement(Body, { requestBody: { content: { 'application/json': { schema: { type: 'object', required: ['body'], properties: { body: { type: 'string' } } } } } }, contentType: 'application/json', isExecute: true, requestBodyValue: state.body, userHasEditedBody: state.edited, onChange: value => { submitted.push(value); setState({ body: value, edited: true }); } });
  }
  let tree;
  await act(async () => { tree = create(React.createElement(SwaggerState)); });
  assert.equal(tree.root.findByProps({ name: 'body' }).props.value, '');
  await act(async () => { tree.root.findByProps({ name: 'body' }).props.onChange({ target: { value: 'Keep this text' } }); });
  assert.equal(JSON.parse(submitted.at(-1)).body, 'Keep this text');
  assert.equal(tree.root.findByProps({ name: 'body' }).props.value, 'Keep this text');
  await act(async () => { reset(); });
  assert.equal(tree.root.findByProps({ name: 'body' }).props.value, '');
});
