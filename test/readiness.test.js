import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inspectToolCatalog } from '../lib/readiness.js';

const valid = () => ({ name: 'whoami', title: 'Who am I', inputSchema: { type: 'object' }, annotations: { readOnlyHint: true, destructiveHint: false } });
test('readiness accepts an annotated catalog', () => {
    assert.deepEqual(inspectToolCatalog([valid()], ['whoami']), []);
});
test('readiness catches missing tools, duplicates and invalid annotations', () => {
    const tool = valid();
    tool.annotations = { readOnlyHint: 'true' };
    const issues = inspectToolCatalog([tool, tool], ['whoami', 'projects_list']);
    assert.ok(issues.some((s) => s.includes('Missing tool: projects_list')));
    assert.ok(issues.some((s) => s.includes('Duplicate tool')));
    assert.ok(issues.some((s) => s.includes('missing boolean')));
});
test('readiness rejects contradictory hints and catalog drift', () => {
    const tool = valid();
    tool.annotations.destructiveHint = true;
    const issues = inspectToolCatalog([tool], []);
    assert.ok(issues.some((s) => s.includes('contradictory')));
    assert.ok(issues.some((s) => s.includes('Unexpected tool')));
    assert.ok(inspectToolCatalog(null, []).length);
});
