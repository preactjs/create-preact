#!/usr/bin/env node
import { promises as fs, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as prompts from '@clack/prompts';
import { x } from 'tinyexec';
import * as kl from 'kolorist';

const s = prompts.spinner();
const brandColor = /** @type {const} */ ([174, 128, 255]);

const HELP = `
Usage: create-preact [project-directory] [options]

Options:
  --ts, --js               Project language (default: JavaScript)
  --router, --no-router    Use preact-iso for routing (default: no)
  --prerender, --no-prerender
                           Prerender the app (SSG) (default: no)
  --eslint, --no-eslint    Use ESLint (default: no)
  -y, --yes                Use the defaults for any option not provided
  --skip-hints             Skip the "Getting Started" instructions
  -h, --help               Show this help message

Prompts are skipped for any option provided as a flag. When not run in an
interactive terminal, the defaults are used and a project directory is required.

Examples:
  npm init preact my-app -- --ts --router --prerender
  npm init preact my-app -- --yes
`;

(async function createPreact() {
	const args = process.argv.slice(2);

	if (args.includes('--help') || args.includes('-h')) {
		console.log(HELP.trim());
		return;
	}

	// Silences the 'Getting Started' info, mainly
	// for use in other initializers that may wrap this
	// one but provide their own scripts/instructions.
	const skipHint = args.includes('--skip-hints');
	const argDir = args.find((arg) => !arg.startsWith('-'));
	const useDefaults = args.includes('--yes') || args.includes('-y') || !process.stdin.isTTY;
	const packageManager = getPkgManager();

	/**
	 * @param {string} name
	 * @returns {boolean | undefined}
	 */
	const getFlag = (name) =>
		args.includes(`--${name}`) ? true : args.includes(`--no-${name}`) ? false : undefined;

	const argLanguage = args.includes('--ts') ? 'ts' : args.includes('--js') ? 'js' : undefined;

	if (!argDir && !process.stdin.isTTY) {
		console.error(
			'A project directory is required when not running in an interactive terminal, e.g. `npm init preact my-app -- --yes`',
		);
		process.exit(1);
	}

	/**
	 * Skips the prompt if the option was provided as a flag or if we're using defaults
	 *
	 * @template T
	 * @param {T | undefined} value
	 * @param {T} defaultValue
	 * @param {() => Promise<T | symbol>} prompt
	 */
	const resolveOption = (value, defaultValue, prompt) =>
		value !== undefined
			? Promise.resolve(value)
			: useDefaults
			? Promise.resolve(defaultValue)
			: prompt();

	prompts.intro(
		kl.trueColor(...brandColor)(
			'Preact - Fast 3kB alternative to React with the same modern API',
		),
	);

	const { dir, language, useRouter, usePrerender, useESLint } = await prompts.group(
		{
			dir: () =>
				argDir
					? Promise.resolve(argDir)
					: prompts.text({
							message: 'Project directory:',
							placeholder: 'my-preact-app',
							validate(value) {
								if (value.length == 0) {
									return 'Directory name is required!';
								} else if (existsSync(value)) {
									return 'Refusing to overwrite existing directory or file! Please provide a non-clashing name.';
								}
							},
					  }),
			language: () =>
				resolveOption(argLanguage, 'js', () =>
					prompts.select({
						message: 'Project language:',
						initialValue: 'js',
						options: [
							{ value: 'js', label: 'JavaScript' },
							{ value: 'ts', label: 'TypeScript' },
						],
					}),
				),
			useRouter: () =>
				resolveOption(getFlag('router'), false, () =>
					prompts.confirm({
						message: 'Use router?',
						initialValue: false,
					}),
				),
			usePrerender: () =>
				resolveOption(getFlag('prerender'), false, () =>
					prompts.confirm({
						message: 'Prerender app (SSG)?',
						initialValue: false,
					}),
				),
			useESLint: () =>
				resolveOption(getFlag('eslint'), false, () =>
					prompts.confirm({
						message: 'Use ESLint?',
						initialValue: false,
					}),
				),
		},
		{
			onCancel: () => {
				prompts.cancel(kl.yellow('Cancelled'));
				process.exit(0);
			},
		},
	);
	const targetDir = resolve(process.cwd(), dir);
	const useTS = language === 'ts';
	/** @type {ConfigOptions} */
	const opts = { packageManager, useTS, useRouter, usePrerender, useESLint };

	await useSpinner(
		'Setting up your project directory...',
		() => scaffold(targetDir, opts),
		'Set up project directory',
	);

	await useSpinner(
		'Installing project dependencies...',
		() => installDeps(targetDir, opts),
		'Installed project dependencies',
	);

	if (!skipHint) {
		const gettingStarted = `
			${kl.dim('$')} ${kl.lightBlue(`cd ${dir}`)}
			${kl.dim('$')} ${kl.lightBlue(`${packageManager == 'npm' ? 'npm run' : packageManager} dev`)}
		`;
		prompts.note(gettingStarted.trim().replace(/^\t\t\t/gm, ''), 'Getting Started');
	}

	prompts.outro(kl.green(`You're all set!`));
})();

/**
 * @param {string} startMessage
 * @param {() => Promise<void>} fn
 * @param {string} finishMessage
 */
async function useSpinner(startMessage, fn, finishMessage) {
	s.start(startMessage);
	await fn();
	s.stop(kl.green(finishMessage));
}

/**
 * @typedef {Object} ConfigOptions
 * @property {'yarn' | 'pnpm' | 'npm' | 'bun'} packageManager
 * @property {boolean} useTS
 * @property {boolean} useRouter
 * @property {boolean} usePrerender
 * @property {boolean} useESLint
 */

/**
 * Copy template files to user's chosen directory
 *
 * @param {string} to
 * @param {ConfigOptions} opts
 */
async function scaffold(to, opts) {
	await fs.mkdir(to, { recursive: true });

	const __dirname = dirname(fileURLToPath(import.meta.url));
	await templateDir(resolve(__dirname, '../templates', 'base'), to, opts);

	if (opts.useRouter) {
		await templateDir(
			resolve(__dirname, '../templates', 'config', 'router'),
			resolve(to, 'src'),
			opts,
		);
	}

	if (opts.usePrerender) {
		await templateDir(
			resolve(
				__dirname,
				'../templates',
				'config',
				opts.useRouter ? 'prerender-router' : 'prerender',
			),
			to,
			opts,
		);

		const htmlPath = resolve(to, 'index.html');
		const html = (await fs.readFile(htmlPath, 'utf-8')).replace('<script', '<script prerender');
		await fs.writeFile(htmlPath, html);
	}

	if (opts.useTS) {
		await fs.rename(resolve(to, 'jsconfig.json'), resolve(to, 'tsconfig.json'));

		const htmlPath = resolve(to, 'index.html');
		const html = (await fs.readFile(htmlPath, 'utf-8')).replace('index.jsx', 'index.tsx');
		await fs.writeFile(htmlPath, html);
	}

	if (opts.useESLint) {
		const pkgPath = resolve(to, 'package.json');
		const pkg = JSON.parse(await fs.readFile(pkgPath, 'utf-8'));
		pkg.eslintConfig = {
			extends: 'preact',
		};
		await fs.writeFile(pkgPath, JSON.stringify(pkg, null, '\t'));
	}
}

/**
 * Recursive fs copy, swiped from `create-wmr`:
 * https://github.com/preactjs/wmr/blob/3c5672ecd2f958c8eaf372d33c084dc69228ae3f/packages/create-wmr/src/index.js#L108-L124
 *
 * @param {string} from
 * @param {string} to
 * @param {ConfigOptions} opts
 */
async function templateDir(from, to, opts) {
	const files = await fs.readdir(from);
	const results = await Promise.all(
		files.map(async (f) => {
			if (f == '.' || f == '..') return;
			const filename = resolve(from, f);
			if ((await fs.stat(filename)).isDirectory()) {
				await fs.mkdir(resolve(to, f), { recursive: true });
				return templateDir(filename, resolve(to, f), opts);
			}
			if (opts.useTS && /\.jsx?$/.test(f)) f = f.replace('.js', '.ts');
			if (opts.packageManager !== 'npm' && f === 'README.md') {
				return await fs.writeFile(
					resolve(to, f),
					(await fs.readFile(filename, 'utf-8')).replace(/npm run/g, opts.packageManager),
				);
			}
			// Publishing to npm renames the .gitignore to .npmignore
			// https://github.com/npm/npm/issues/7252#issuecomment-253339460
			if (f === '_gitignore') f = '.gitignore';
			await fs.copyFile(filename, resolve(to, f));
		}),
	);
	return results.flat(99);
}

/**
 * @param {string} to
 * @param {ConfigOptions} opts
 */
async function installDeps(to, opts) {
	const dependencies = [];
	const devDependencies = [];

	const installOpts = {
		packageManager: opts.packageManager,
		to,
	};

	if (opts.useTS) devDependencies.push('typescript');
	if (opts.useRouter) dependencies.push('preact-iso');
	if (opts.usePrerender) dependencies.push('preact-iso', 'preact-render-to-string');
	if (opts.useESLint) devDependencies.push('eslint', 'eslint-config-preact');

	await installPackages(dependencies, { ...installOpts });
	devDependencies.length &&
		(await installPackages(devDependencies, { ...installOpts, dev: true }));
}

/**
 * @param {string[]} pkgs
 * @param {{ packageManager: 'yarn' | 'pnpm' | 'npm' | 'bun', to: string, dev?: boolean }} opts
 */
function installPackages(pkgs, opts) {
	return x(
		opts.packageManager,
		[
			// `yarn add` will fail if nothing is provided
			opts.packageManager === 'yarn' ? (pkgs.length ? 'add' : '') : 'install',
			opts.dev ? '-D' : '',
			...pkgs,
		].filter(Boolean),
		{
			nodeOptions: {
				stdio: 'ignore',
				cwd: opts.to,
			},
		},
	);
}

/**
 * @returns {'yarn' | 'pnpm' | 'npm' | 'bun'}
 */
function getPkgManager() {
	const userAgent = process.env.npm_config_user_agent || '';
	if (userAgent.startsWith('yarn')) return 'yarn';
	if (userAgent.startsWith('pnpm')) return 'pnpm';
	if (!!process.versions.bun) return 'bun';
	return 'npm';
}
