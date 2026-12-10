"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const node_url_1 = require("node:url");
const vite_1 = require("vite");
const config_1 = require("vitest/config");
const vite_config_app_1 = __importDefault(require("./vite.config.app"));
exports.default = (0, vite_1.mergeConfig)(vite_config_app_1.default, (0, config_1.defineConfig)({
    test: {
        globals: true,
        environment: 'jsdom',
        exclude: [...config_1.configDefaults.exclude, 'e2e/*'],
        root: (0, node_url_1.fileURLToPath)(new URL('./', import.meta.url)),
        alias: {
            '@/': new URL('./src/', import.meta.url).pathname,
        },
        transformMode: {
            web: [/\.[jt]sx$/],
        },
        deps: {
            inline: ['element-plus'],
        },
        setupFiles: ['./src/__test__/setup-tests.ts'],
        reporters: ['default', 'junit'],
        outputFile: './reports/junit.xml',
        coverage: {
            all: true,
            reportsDirectory: './reports/coverage',
            reporter: ['text', 'json', 'html', 'cobertura', 'lcov'],
            include: ['src/**/*.{js,jsx,ts,tsx,vue}'],
            exclude: [
                'src/**/*.d.ts',
                '**/__mocks__/**',
                '**/__tests__/**',
                '**/__test__/**',
                '**/*.spec.ts',
                '**/*.mock.ts',
                'src/main.ts',
                'src/print-module/print.ts',
                'src/locales/**',
                '**/router/routes.ts',
                '**/router/index.ts',
                '**/build-lang-files.js',
                // Libs where we assume that they are tested by the maintainer
                'src/libs/**',
            ],
        },
    },
}));
