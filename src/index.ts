import type {ModulePlugin} from '../../../src/api.js';
import {createCommand} from './commands.js';
import {openProfileChat, profileSessions, profileTable, registerChatProfile, resumeProfileChat} from './deps/chat.js';
import {noopLog} from './deps/host.js';
import {buildFromArgs} from './profile.js';

const plugin: ModulePlugin = host => {
	const log = (host.log ?? noopLog).child('clan');
	log.debug('plugin loaded');
	const dataDir = host.dataDir;
	const unregister = registerChatProfile({id: 'clan', owner: 'clan', build: names => buildFromArgs(dataDir, names)});
	if (!unregister) log.warn('chat profile source refused');
	// A reload (mod reload): the profile source leaves chat, so the new copy can register it again.
	host.onDispose?.(() => unregister?.());
	return [
		createCommand({
			openChat: openProfileChat,
			profileSessions,
			resumeChat: resumeProfileChat,
			table: ctx => profileTable('clan', ctx),
			dataDir,
			onSkipped: count => log.warn('persona files skipped', {count}),
		}),
	];
};

export default plugin;
