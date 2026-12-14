export function inspectToolCatalog(tools, expectedNames) {
    const issues = [];
    if (!Array.isArray(tools)) return ['tools/list did not return a tool array'];
    const names = new Set();
    for (const tool of tools) {
        if (names.has(tool.name)) issues.push(`Duplicate tool: ${tool.name}`);
        names.add(tool.name);
        if (typeof tool.title !== 'string' || !tool.title.trim()) issues.push(`${tool.name}: missing title`);
        const hints = tool.annotations ?? {};
        if (typeof hints.readOnlyHint !== 'boolean' || typeof hints.destructiveHint !== 'boolean') {
            issues.push(`${tool.name}: missing boolean readOnlyHint or destructiveHint`);
        }
        if (hints.readOnlyHint === true && hints.destructiveHint === true) {
            issues.push(`${tool.name}: contradictory read-only and destructive hints`);
        }
        if (tool.inputSchema?.type !== 'object') issues.push(`${tool.name}: missing object inputSchema`);
    }
    for (const name of expectedNames) if (!names.has(name)) issues.push(`Missing tool: ${name}`);
    for (const name of names) if (!expectedNames.includes(name)) issues.push(`Unexpected tool: ${name}`);
    return issues;
}
