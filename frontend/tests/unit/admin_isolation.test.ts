import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Validates Constitution Principle II, ADR-002, and FR-014.8:
 * The public React Single-Page Application (SPA) production build must contain
 * 0 bytes of staff management UI, administrative route bundles, or secret administrative paths.
 */
describe('Public SPA Administrative Isolation (FR-014.8 & Constitution Principle II)', () => {
  const srcDir = path.resolve(__dirname, '../../src');

  function getAllFiles(dirPath: string, arrayOfFiles: string[] = []): string[] {
    const files = fs.readdirSync(dirPath);

    files.forEach((file) => {
      const fullPath = path.join(dirPath, file);
      if (fs.statSync(fullPath).isDirectory()) {
        arrayOfFiles = getAllFiles(fullPath, arrayOfFiles);
      } else if (file.endsWith('.ts') || file.endsWith('.tsx') || file.endsWith('.json')) {
        arrayOfFiles.push(fullPath);
      }
    });

    return arrayOfFiles;
  }

  const allSourceFiles = getAllFiles(srcDir);

  it('contains zero references to private administrative portal path', () => {
    const forbiddenPatterns = [
      'secure-admin-portal',
      'unigerman-secure-admin-portal',
      '/staff-admin',
      'staff_admin',
    ];

    const violations: { file: string; match: string }[] = [];

    allSourceFiles.forEach((filePath) => {
      const content = fs.readFileSync(filePath, 'utf-8');
      forbiddenPatterns.forEach((pattern) => {
        if (content.includes(pattern)) {
          violations.push({ file: path.relative(srcDir, filePath), match: pattern });
        }
      });
    });

    expect(violations).toEqual([]);
  });

  it('contains zero staff administrative route components in the React SPA routing table', () => {
    const forbiddenRoutes = [
      'path: "/admin"',
      'path: "/staff"',
      'path: "admin"',
      'path: "staff"',
      'AdminDashboard',
      'StaffDashboard',
      'DossierReview',
    ];

    const violations: { file: string; match: string }[] = [];

    allSourceFiles.forEach((filePath) => {
      const content = fs.readFileSync(filePath, 'utf-8');
      forbiddenRoutes.forEach((pattern) => {
        if (content.includes(pattern)) {
          violations.push({ file: path.relative(srcDir, filePath), match: pattern });
        }
      });
    });

    expect(violations).toEqual([]);
  });

  it('contains zero client-facing refund actions or endpoints in the SPA (Constitution Principle IV)', () => {
    // Only student cancellation while unpaid is allowed; refunds are strictly staff Django Admin
    const forbiddenRefundCalls = [
      '/api/v1/refund',
      'api/v1/orders/refund',
      'requestRefund',
      'processRefund',
    ];

    const violations: { file: string; match: string }[] = [];

    allSourceFiles.forEach((filePath) => {
      const content = fs.readFileSync(filePath, 'utf-8');
      forbiddenRefundCalls.forEach((pattern) => {
        if (content.includes(pattern)) {
          violations.push({ file: path.relative(srcDir, filePath), match: pattern });
        }
      });
    });

    expect(violations).toEqual([]);
  });
});
