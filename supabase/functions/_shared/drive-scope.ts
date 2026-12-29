// Drive access is derived from the project. A client body cannot name a folder.

export function cleanDriveId(value: string | null | undefined) {
  const id = String(value || "").replace(/[^a-zA-Z0-9_-]/g, "");
  return id.length >= 10 && id.length <= 128 ? id : "";
}

export function folderFromProject(row: { drive_folder_id?: string | null } | null) {
  return cleanDriveId(row?.drive_folder_id);
}

export function rejectClientFolder(body: Record<string, unknown>) {
  return body.folderId != null || body.folder_id != null || body.fileId != null || body.file_id != null;
}
