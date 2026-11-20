import fs from 'fs';
import path from 'path';

describe('Docker Pre-Bundle Containerization & Size Tests', () => {
  const rootDir = path.resolve(__dirname, '../../');
  const dockerfilePath = path.join(rootDir, 'Dockerfile');
  const dockerignorePath = path.join(rootDir, '.dockerignore');
  const composePath = path.join(rootDir, 'docker-compose.yml');
  const entrypointPath = path.join(rootDir, 'docker-entrypoint.sh');

  test('Dockerfile exists and is properly configured for < 30 MB target', () => {
    expect(fs.existsSync(dockerfilePath)).toBe(true);
    const content = fs.readFileSync(dockerfilePath, 'utf-8');

    // Base image must be lightweight Alpine (~7.4 MB)
    expect(content).toContain('FROM alpine:3.20 AS prebundle');

    // Must set up non-root unprivileged user for security
    expect(content).toContain('adduser -u 10001 -S appuser');
    expect(content).toContain('USER appuser');

    // Must copy required pre-bundle source directories
    expect(content).toContain('COPY --chown=appuser:appgroup app/ ./app/');
    expect(content).toContain('COPY --chown=appuser:appgroup src/ ./src/');
    expect(content).toContain('COPY --chown=appuser:appgroup modules/ ./modules/');
    expect(content).toContain('COPY --chown=appuser:appgroup assets/ ./assets/');
    expect(content).toContain('package.json');
    expect(content).toContain('app.json');

    // Must define healthcheck and entrypoint
    expect(content).toContain('HEALTHCHECK');
    expect(content).toContain('ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]');
  });

  test('.dockerignore exists and excludes heavy artifacts to keep size < 30 MB', () => {
    expect(fs.existsSync(dockerignorePath)).toBe(true);
    const content = fs.readFileSync(dockerignorePath, 'utf-8');

    // Must exclude heavy dependencies and tools
    expect(content).toContain('node_modules/');
    expect(content).toContain('.tools/');
    expect(content).toContain('.git/');
    expect(content).toContain('.expo/');
    expect(content).toContain('android/app/build/');
    expect(content).toContain('android/.gradle/');
    expect(content).toContain('coverage/');
  });

  test('docker-entrypoint.sh exists and is executable', () => {
    expect(fs.existsSync(entrypointPath)).toBe(true);
    const stats = fs.statSync(entrypointPath);
    // Check executable bit for owner/group/others
    const isExecutable = !!(stats.mode & 0o111);
    expect(isExecutable).toBe(true);

    const content = fs.readFileSync(entrypointPath, 'utf-8');
    expect(content).toContain('#!/bin/sh');
    expect(content).toContain('print_info');
    expect(content).toContain('verify_integrity');
    expect(content).toContain('check_size');
    expect(content).toContain('check_health');
  });

  test('docker-compose.yml exists and defines prebundle service', () => {
    expect(fs.existsSync(composePath)).toBe(true);
    const content = fs.readFileSync(composePath, 'utf-8');

    expect(content).toContain('services:');
    expect(content).toContain('reelguard-prebundle:');
    expect(content).toContain('target: prebundle');
    expect(content).toContain('8080:8080');
  });

  test('Pre-bundle application source files size is strictly < 30 MB', () => {
    const ignoredDirs = [
      'node_modules',
      '.tools',
      '.git',
      '.expo',
      'android',
      'docs',
      'starter_files',
      'coverage',
      'dist',
      '.idea',
      '.vscode',
    ];

    let totalBytes = 0;
    const includedFiles: string[] = [];

    function calculateDirSize(currentDir: string) {
      const entries = fs.readdirSync(currentDir, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.isDirectory()) {
          if (!ignoredDirs.includes(entry.name)) {
            calculateDirSize(path.join(currentDir, entry.name));
          }
        } else if (entry.isFile()) {
          const filePath = path.join(currentDir, entry.name);
          const stat = fs.statSync(filePath);
          totalBytes += stat.size;
          includedFiles.push(path.relative(rootDir, filePath));
        }
      }
    }

    calculateDirSize(rootDir);

    const totalMB = totalBytes / (1024 * 1024);
    // Source files should be around 1-3 MB, far less than 30 MB
    expect(totalMB).toBeLessThan(30);
    // Strict expectation: less than 10 MB
    expect(totalMB).toBeLessThan(10);
    // Alpine 3.20 base image is ~7.4 MB. Base + source should easily fit under 30 MB!
    const estimatedTotalContainerMB = 7.4 + totalMB;
    expect(estimatedTotalContainerMB).toBeLessThan(30);

    // Verify key files are present in the audited list
    expect(includedFiles).toContain('package.json');
    expect(includedFiles).toContain('app.json');
    expect(includedFiles).toContain('Dockerfile');
    expect(includedFiles).toContain('.dockerignore');
    expect(includedFiles).toContain('docker-entrypoint.sh');
  });
});

