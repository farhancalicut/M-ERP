export interface FirebaseApp {
  name: string;
  options: Record<string, unknown>;
}

const demoApp: FirebaseApp = {
  name: "[DEFAULT]",
  options: { projectId: "hikma-erp-demo" },
};

export function initializeApp(): FirebaseApp {
  return demoApp;
}

export function getApps(): FirebaseApp[] {
  return [demoApp];
}

export function getApp(): FirebaseApp {
  return demoApp;
}

export default demoApp;
