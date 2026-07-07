import { v4 as uuidv4 } from "uuid";

const REPORTER_ID_KEY = "ratmap-reporter-id";

export function getReporterId(): string {
  let id = localStorage.getItem(REPORTER_ID_KEY);
  if (!id) {
    id = uuidv4();
    localStorage.setItem(REPORTER_ID_KEY, id);
  }
  return id;
}
