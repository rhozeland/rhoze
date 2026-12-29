import { describe, expect, it } from "vitest";
import { CLIENT_WORKSPACES_FOLDER, cleanDriveId, clientWorkspacesQuery, folderFromProject, rejectClientFolder } from "../../supabase/functions/_shared/drive-scope";

describe("drive folder scope", () => {
  it("reads the folder from the project record only", () => {
    expect(folderFromProject({ drive_folder_id: "abc1234567" })).toBe("abc1234567");
    expect(folderFromProject({ drive_folder_id: null })).toBe("");
    expect(cleanDriveId("../etc")).toBe("");
  });
  it("flags a client body that tries to name a folder or file", () => {
    expect(rejectClientFolder({ release_id: "r1" })).toBe(false);
    expect(rejectClientFolder({ folderId: "abc" })).toBe(true);
    expect(rejectClientFolder({ file_id: "xyz" })).toBe(true);
  });
  it("looks up the private client workspaces folder in My Drive", () => {
    expect(CLIENT_WORKSPACES_FOLDER).toBe("Rhozeland Client Workspaces");
    expect(clientWorkspacesQuery()).toContain("'root' in parents");
    expect(clientWorkspacesQuery()).toContain("Rhozeland Client Workspaces");
  });
});
