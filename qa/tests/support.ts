/** Where the system under test lives. Defaults match docker-compose.yml. */
export const apiUrl = process.env.QA_API_URL ?? "http://localhost:3001";

/** The environment name the system is expected to report. */
export const expectedEnvironment = process.env.QA_EXPECTED_ENV ?? "local";
