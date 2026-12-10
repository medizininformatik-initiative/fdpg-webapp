"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const node_url_1 = require("node:url");
const path_1 = require("path");
const vite_1 = require("vite");
const plugin_vue_1 = __importDefault(require("@vitejs/plugin-vue"));
const vite_2 = __importDefault(require("@intlify/unplugin-vue-i18n/vite"));
const vite_3 = __importDefault(require("unplugin-auto-import/vite"));
const vite_4 = __importDefault(require("unplugin-vue-components/vite"));
const resolvers_1 = require("unplugin-vue-components/resolvers");
// https://vitejs.dev/config/
exports.default = (0, vite_1.defineConfig)({
    plugins: [
        (0, plugin_vue_1.default)(),
        (0, vite_2.default)({
            include: (0, path_1.resolve)(__dirname, './src/assets/locales/**'),
            runtimeOnly: false,
        }),
        (0, vite_3.default)({
            resolvers: [(0, resolvers_1.ElementPlusResolver)()],
        }),
        (0, vite_4.default)({
            resolvers: [(0, resolvers_1.ElementPlusResolver)()],
        }),
    ],
    resolve: {
        alias: {
            '@': (0, node_url_1.fileURLToPath)(new node_url_1.URL('./src', import.meta.url)),
        },
    },
    build: {
        rollupOptions: {
            input: {
                print: (0, path_1.resolve)(__dirname, 'index.print.html'),
            },
            output: [
                {
                    name: 'print',
                    dir: 'print-frontend',
                },
            ],
        },
    },
});
