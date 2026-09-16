import express, { type RequestHandler } from "express";
import request from "supertest";
import { jest } from "@jest/globals";
import { createEmployeeImportRouter } from "./features/employee-import/employee-import.routes.js";
import type { EmployeeImportService } from "./features/employee-import/employee-import.service.js";
import {
  requireEmployeeImportPermission,
  requirePortalIdentity,
} from "./middleware/portalAuth.js";
import { errorHandler } from "./middleware/errorHandler.js";

function testApp(service: EmployeeImportService) {
  const app = express();
  const testIdentity: RequestHandler = (req, _res, next) => {
    if (req.header("x-test-user"))
      req.portalIdentity = {
        userId: "admin-1",
        permissions: req.header("x-test-permission") ? ["employee.import"] : [],
      };
    next();
  };
  app.use(testIdentity);
  app.use(
    "/api/v1/admin/employees",
    createEmployeeImportRouter(
      service,
      [requirePortalIdentity, requireEmployeeImportPermission],
      1000,
    ),
  );
  app.use(errorHandler);
  return app;
}

describe("employee-data-import.T06 API", () => {
  const service = { import: jest.fn() } as unknown as EmployeeImportService;
  beforeEach(() => jest.clearAllMocks());

  it("returns 401 without an authenticated portal identity and 403 without permission", async () => {
    expect(
      (await request(testApp(service)).post("/api/v1/admin/employees/import"))
        .status,
    ).toBe(401);
    expect(
      (
        await request(testApp(service))
          .post("/api/v1/admin/employees/import")
          .set("x-test-user", "yes")
      ).status,
    ).toBe(403);
    expect(service.import).not.toHaveBeenCalled();
  });

  it("rejects a missing or unsupported file before invoking the service", async () => {
    const headers = { "x-test-user": "yes", "x-test-permission": "yes" };
    expect(
      (
        await request(testApp(service))
          .post("/api/v1/admin/employees/import")
          .set(headers)
      ).status,
    ).toBe(400);
    expect(
      (
        await request(testApp(service))
          .post("/api/v1/admin/employees/import")
          .set(headers)
          .attach("file", Buffer.from("x"), {
            filename: "employees.csv",
            contentType: "text/csv",
          })
      ).status,
    ).toBe(400);
    expect(service.import).not.toHaveBeenCalled();
  });

  it("returns the contract success summary for an authorised upload", async () => {
    (
      service.import as jest.MockedFunction<EmployeeImportService["import"]>
    ).mockResolvedValue({ totalRows: 2, importedRows: 2, failedRows: 0 });
    const response = await request(testApp(service))
      .post("/api/v1/admin/employees/import")
      .set({ "x-test-user": "yes", "x-test-permission": "yes" })
      .attach("file", Buffer.from("xlsx"), {
        filename: "employees.xlsx",
        contentType:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
    expect(response.status).toBe(200);
    expect(response.body.summary).toEqual({
      totalRows: 2,
      importedRows: 2,
      failedRows: 0,
    });
  });

  it("protects and downloads the standard XLSX template", async () => {
    expect(
      (
        await request(testApp(service)).get(
          "/api/v1/admin/employees/import-template",
        )
      ).status,
    ).toBe(401);
    const response = await request(testApp(service))
      .get("/api/v1/admin/employees/import-template")
      .set({ "x-test-user": "yes", "x-test-permission": "yes" });
    expect(response.status).toBe(200);
    expect(response.headers["content-type"]).toContain(
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    expect(response.headers["content-disposition"]).toContain(
      "employee-import-template.xlsx",
    );
    expect(Number(response.headers["content-length"])).toBeGreaterThan(0);
  });
});
