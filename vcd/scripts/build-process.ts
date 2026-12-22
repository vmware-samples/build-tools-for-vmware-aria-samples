const fs = require("fs");

const manifestFile = "src/public/manifest.json";
const cycle = process.argv[2];
if (cycle === "prebuild") {
	fs.copyFileSync(manifestFile, `${manifestFile}.temp`);
	const cleanXml = fs
		.readFileSync("pom.xml", "utf8")
		.replace(/<!--[\s\S]*?-->/g, "")
		.replace(/<\?[\s\S]*?\?>/g, "");
	const tagRegex = /<(\/?)([a-zA-Z0-9_.:-]+)([^>]*)>/g;
	const project = { groupId: "", artifactId: "", version: "" };
	const parent = { groupId: "", version: "" };
	let depth = 0;
	let section = "";
	let currentTag = "";
	let contentStart = 0;
	let match = tagRegex.exec(cleanXml);

	while (match !== null) {
		const closing = match[1];
		const name = match[2];
		const attrs = match[3];
		if (!closing && /\/\s*$/.test(attrs)) {
			match = tagRegex.exec(cleanXml);
			continue;
		}
		if (!closing) {
			depth++;
			if (depth === 2) {
				section = name;
				currentTag = name;
				contentStart = tagRegex.lastIndex;
			} else if (depth === 3 && section === "parent") {
				currentTag = name;
				contentStart = tagRegex.lastIndex;
			} else {
				currentTag = "";
			}
		} else {
			const value = cleanXml.slice(contentStart, match.index).trim();
			if (depth === 2 && currentTag === name) {
				if (name === "groupId" || name === "artifactId" || name === "version") {
					project[name] = value;
				}
			} else if (depth === 3 && section === "parent" && currentTag === name) {
				if (name === "groupId" || name === "version") {
					parent[name] = value;
				}
			}
			currentTag = "";
			if (depth === 2) {
				section = "";
			}
			depth--;
		}
		match = tagRegex.exec(cleanXml);
	}

	const groupId = project.groupId || parent.groupId;
	const artifactId = project.artifactId;
	const version = project.version || parent.version;

	let manifestContent = fs.readFileSync(manifestFile, "utf8");
	manifestContent = manifestContent.replace("VERSION_PLACEHOLDER", version);
	manifestContent = manifestContent.replace("NAME_PLACEHOLDER", `${groupId}.${artifactId}`);
	manifestContent = manifestContent.replace(
		"URN_PLACEHOLDER",
		`${groupId}.${artifactId}`.replace(/\./g, ":")
	);

	fs.writeFileSync(manifestFile, manifestContent);
} else if (cycle === "postbuild") {
	fs.copyFileSync(`${manifestFile}.temp`, manifestFile);
	fs.rmSync(`${manifestFile}.temp`, {
		force: true
	});
} else {
	console.log("Unknown argument");
}