"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.GitHandlers = void 0;
const types_js_1 = require("@modelcontextprotocol/sdk/types.js");
const BaseHandler_js_1 = require("./BaseHandler.js");
const errors_js_1 = require("../lib/errors.js");
class GitHandlers extends BaseHandler_js_1.BaseHandler {
    getTools() {
        return [
            {
                name: 'git_repos',
                description: 'List all gCTS repositories registered on this SAP system.',
                inputSchema: { type: 'object', properties: {} }
            },
            {
                name: 'git_pull',
                description: 'Pull from a gCTS repository, importing commits into the SAP system. ' +
                    'Used in the cherry-pick pipeline to import transports across systems.',
                inputSchema: {
                    type: 'object',
                    properties: {
                        repoId: { type: 'string', description: 'Repository ID or URL as returned by git_repos' },
                        branch: { type: 'string', description: 'Branch to pull from (default: current branch)' }
                    },
                    required: ['repoId']
                }
            }
        ];
    }
    handle(toolName, args) {
        return __awaiter(this, void 0, void 0, function* () {
            switch (toolName) {
                case 'git_repos': return this.handleRepos();
                case 'git_pull': return this.handlePull(args);
                default: throw new types_js_1.McpError(types_js_1.ErrorCode.MethodNotFound, `Unknown tool: ${toolName}`);
            }
        });
    }
    handleRepos() {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const repos = yield this.withSession(() => this.adtclient.gitRepos());
                return this.success({ repos });
            }
            catch (error) {
                this.fail((0, errors_js_1.formatError)('git_repos', error));
            }
        });
    }
    handlePull(args) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const result = yield this.withSession(() => this.adtclient.gitPullRepo(args.repoId, args.branch));
                return this.success({ result });
            }
            catch (error) {
                this.fail((0, errors_js_1.formatError)(`git_pull(${args.repoId})`, error));
            }
        });
    }
}
exports.GitHandlers = GitHandlers;
