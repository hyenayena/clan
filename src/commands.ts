import path from 'node:path';
import type {Command, CommandContext, CommandErrorKind, StyledBlock} from '../../../src/api.js';
import type {ChatProfile, ProfileSessionInfo, ProfileTable} from './deps/chat.js';
import {loadPersonas, personaDir, type LoadedPersonas} from './personas.js';
import {buildProfile} from './profile.js';
import {workPrompt} from './prompts.js';

export const MAX_PERSONAS = 6;
const MIN_PREFIX = 8;
const LISTED = 100;
const NO_SESSIONS = 'No clan sessions yet; start one with "clan start"';

export type ClanDeps = {
	openChat: (profile: ChatProfile, ctx: CommandContext) => Promise<void>;
	profileSessions: (id: string, limit?: number) => Promise<ProfileSessionInfo[]>;
	resumeChat: (sessionId: string, ctx: CommandContext) => Promise<void>;
	/** The clan chat open now; throws when there is none. */
	table: (ctx: CommandContext) => ProfileTable;
	dataDir: string;
	onSkipped?: (count: number) => void;
};

const fail = (kind: CommandErrorKind, message: string): Error => Object.assign(new Error(message), {kind});

async function load(deps: ClanDeps): Promise<{dir: string} & LoadedPersonas> {
	const dir = personaDir(deps.dataDir);
	const loaded = await loadPersonas(dir);
	if (loaded.skipped.length > 0) deps.onSkipped?.(loaded.skipped.length);
	return {dir, ...loaded};
}

async function start(names: string[], deps: ClanDeps, ctx: CommandContext): Promise<void> {
	const {dir, personas, skipped} = await load(deps);
	if (personas.length === 0) {
		throw fail('invalid', skipped.length > 0 ? `No persona in ${dir} can be read; "clan personas" shows why` : `No personas in ${dir}; add <name>.md files there`);
	}
	const chosen = [];
	if (names.length === 0) chosen.push(...personas);
	for (const name of new Set(names)) {
		const found = personas.find(p => p.name === name);
		if (!found) {
			const broken = skipped.find(s => s.file === `${name}.md`);
			if (broken) throw fail('invalid', `Persona ${name.slice(0, 64)} cannot be read: ${broken.reason}. Fix ${path.join(dir, broken.file)}`);
			throw fail('invalid', `Unknown persona: ${name.slice(0, 64)}. There are: ${personas.map(p => p.name).join(', ')}`);
		}
		chosen.push(found);
	}
	if (chosen.length > MAX_PERSONAS) {
		throw fail('usage', `A clan chat takes at most ${MAX_PERSONAS} personas; name them: clan start <persona>…`);
	}
	await deps.openChat(buildProfile(chosen), ctx);
}

const stamp = (at: number): string => new Date(at).toISOString().slice(0, 16).replace('T', ' ');
const oneLine = (text: string, max: number): string => {
	const flat = Array.from(text.replace(/\s+/gu, ' ').trim());
	return flat.length <= max ? flat.join('') : `${flat.slice(0, max - 1).join('')}…`;
};

async function list(deps: ClanDeps, ctx: CommandContext): Promise<void> {
	const sessions = await deps.profileSessions('clan', LISTED);
	if (sessions.length === 0) {
		ctx.print(NO_SESSIONS);
		return;
	}
	const rows = sessions.map(s => [s.sessionId.slice(0, 8), oneLine(s.title ?? '', 60), stamp(s.lastAt), s.args.join(', ')]);
	if (ctx.printStyled) ctx.printStyled([{kind: 'table', head: ['Session', 'Title', 'Last', 'Personas'], rows}]);
	else for (const row of rows) ctx.print(row.join('  '));
}

async function resume(wanted: string | undefined, deps: ClanDeps, ctx: CommandContext): Promise<void> {
	const sessions = await deps.profileSessions('clan', LISTED);
	if (wanted === undefined) {
		if (sessions.length === 0) throw fail('not-found', NO_SESSIONS);
		return deps.resumeChat(sessions[0]!.sessionId, ctx);
	}
	const exact = sessions.find(s => s.sessionId === wanted);
	if (exact) return deps.resumeChat(exact.sessionId, ctx);
	if (wanted.length < MIN_PREFIX) throw fail('usage', `Give at least ${MIN_PREFIX} characters of the session id; "clan list" shows them`);
	const matches = sessions.filter(s => s.sessionId.startsWith(wanted));
	if (matches.length === 0) throw fail('not-found', `No clan session matches "${wanted.slice(0, 64)}". See "clan list"`);
	if (matches.length > 1) throw fail('usage', `"${wanted.slice(0, 64)}" matches ${matches.length} clan sessions; type more of the id`);
	return deps.resumeChat(matches[0]!.sessionId, ctx);
}

const TASK_USAGE = 'clan task [persona] [--project <name>]';

/** The title of a task: its first line, without Markdown marks. */
export const titleOf = (task: string): string => oneLine((task.split('\n').find(l => /[\p{L}\p{N}]/u.test(l)) ?? '').replace(/^[\s#>*_-]+|[\s*_]+$/gu, ''), 80);

async function task(args: string[], deps: ClanDeps, ctx: CommandContext): Promise<void> {
	let name: string | undefined;
	let project: string | undefined;
	for (let i = 0; i < args.length; i++) {
		const word = args[i]!;
		if (word === '--project') {
			project = args[++i];
			if (project === undefined || project.startsWith('--')) throw fail('usage', '--project needs a name');
		} else if (word.startsWith('--') || name !== undefined) throw fail('usage', `Usage: ${TASK_USAGE}`);
		else name = word;
	}
	const {dialog} = ctx;
	if (!dialog) throw fail('failed', 'The task is edited and confirmed in the yena app; run clan task there');
	const table = deps.table(ctx);
	if (name !== undefined && !table.args.includes(name)) throw fail('invalid', `${name.slice(0, 64)} is not at this table. There are: ${table.args.join(', ')}`);
	const line = (await table.lines()).filter(l => name === undefined || l.agent === name).at(-1);
	if (!line) throw fail('not-found', name === undefined ? 'Nobody has spoken here yet; ask the table for a task first' : `${name} has not spoken here yet; ask them for a task first`);
	const {dir, personas} = await load(deps);
	const persona = personas.find(p => p.name === line.agent);
	if (!persona) throw fail('not-found', `Persona ${line.agent.slice(0, 64)} cannot be read in ${dir}; "clan personas" shows why`);
	const text = (await dialog.edit('task.md', `${line.text.trim()}\n`))?.trim();
	if (text === undefined || text === '') return ctx.print('Cancelled; nothing was started.');
	const title = titleOf(text) || 'Task';
	const where = project === undefined ? 'It writes no project files' : `It writes only in a new worktree of ${project}`;
	if (!(await dialog.ask(`Give this task to ${persona.label}? ${where}. Task: ${title}`))) return ctx.print('Cancelled; nothing was started.');
	const sub = await table.start({title, task: workPrompt(persona, text), ...(project !== undefined && {project})});
	ctx.print(`${persona.label} takes it in subchat ${sub}: ${title}. ${where}. The report comes back to this table.`);
}

async function personasList(deps: ClanDeps, ctx: CommandContext): Promise<void> {
	const {dir, personas, skipped} = await load(deps);
	const blocks: StyledBlock[] = [{kind: 'text', text: `Folder: ${dir}`}];
	if (personas.length === 0) blocks.push({kind: 'text', text: 'No personas; add <name>.md files there'});
	else {
		blocks.push({
			kind: 'table',
			head: ['Name', 'Label', 'Tier', 'Colour', 'Kind', 'Tone'],
			rows: personas.map(p => [p.name, p.label, p.tier, p.colour, p.kind, p.tone]),
		});
	}
	if (skipped.length > 0) {
		blocks.push({kind: 'text', text: 'Skipped files:'});
		blocks.push({kind: 'table', head: ['File', 'Reason'], rows: skipped.map(s => [s.file.slice(0, 80), s.reason])});
	}
	if (ctx.printStyled) ctx.printStyled(blocks);
	else {
		for (const b of blocks) {
			if (b.kind === 'text') ctx.print(b.text);
			else if (b.kind === 'table') for (const row of b.rows) ctx.print(row.map(c => String(c)).join('  '));
		}
	}
}

export function createCommand(deps: ClanDeps): Command {
	return {
		name: 'clan',
		description: 'Talk with several personas: weigh a decision or just chat',
		usage: 'clan <subcommand>',
		args: [{name: 'subcommand', description: 'What to do; clan help lists them'}],
		notes: ['Personas are <name>.md files in the clan folder of the md hub.', 'Their lines come from Claude Code through yena\'s chat.'],
		agent: 'confirm',
		subcommands: [
			{
				name: 'start',
				usage: `clan start [persona]…`,
				description: 'Open a chat with the personas',
				agent: 'deny',
				args: [{name: 'persona', description: `Up to ${MAX_PERSONAS}; none means every persona`, optional: true, repeatable: true}],
			},
			{
				name: 'list',
				aliases: ['ls'],
				usage: 'clan list',
				description: 'List the earlier clan sessions',
				agent: 'safe',
			},
			{
				name: 'resume',
				usage: 'clan resume [session]',
				description: 'Reopen an earlier clan session',
				agent: 'deny',
				args: [{name: 'session', description: 'Id or at least 8 characters of it; without it, the newest', optional: true}],
			},
			{
				name: 'task',
				usage: TASK_USAGE,
				description: 'Give the last line of the open clan chat to its persona as work',
				agent: 'deny',
				args: [{name: 'persona', description: 'Whose last line; none means the last one said', optional: true}],
				options: [{name: '--project', value: 'name', description: 'Isolated project to change, in a new worktree'}],
				notes: ['The text opens in your editor, then you confirm it.', 'Without --project it writes no project files.'],
			},
			{
				name: 'personas',
				usage: 'clan personas',
				description: 'List the personas and skipped files',
				agent: 'safe',
			},
		],
		run: async ([sub, ...rest], ctx) => {
			switch (sub) {
				case undefined:
					if (ctx.showHelp) ctx.showHelp();
					else ctx.print('clan <subcommand>');
					return;
				case 'start':
					return start(rest, deps, ctx);
				case 'list':
				case 'ls':
					if (rest.length > 0) throw fail('usage', 'Usage: clan list');
					return list(deps, ctx);
				case 'resume':
					if (rest.length > 1) throw fail('usage', 'Usage: clan resume [session]');
					return resume(rest[0], deps, ctx);
				case 'task':
					return task(rest, deps, ctx);
				case 'personas':
					return personasList(deps, ctx);
				default:
					throw new Error(`Unknown subcommand: ${sub.slice(0, 64)}. See "clan help"`);
			}
		},
	};
}
