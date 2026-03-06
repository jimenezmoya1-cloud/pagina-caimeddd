/**
 * Google Drive Service for CAIMED Score
 * Handles authentication and Google Drive uploads.
 */

const GOOGLE_CLIENT_ID = "YOUR_GOOGLE_CLIENT_ID"; // TODO: Replace with real Client ID
const GOOGLE_DISCOVERY_DOCS = ["https://www.googleapis.com/discovery/v1/apis/drive/v3/rest"];
const GOOGLE_SCOPES = "https://www.googleapis.com/auth/drive.file";

let tokenClient;
let gapiInited = false;
let gisInited = false;

/**
 * Initializes Google API Client
 */
async function initializeGapiClient() {
    await gapi.client.init({
        clientId: GOOGLE_CLIENT_ID,
        discoveryDocs: GOOGLE_DISCOVERY_DOCS,
    });
    gapiInited = true;
}

/**
 * Initializes Google Identity Services
 */
function initializeGisClient() {
    tokenClient = google.accounts.oauth2.initTokenClient({
        client_id: GOOGLE_CLIENT_ID,
        scope: GOOGLE_SCOPES,
        callback: '', // defined later
    });
    gisInited = true;
}

/**
 * Loads the GAPI and GIS libraries
 */
function loadGoogleLibraries() {
    gapi.load('client', initializeGapiClient);
    initializeGisClient();
}

/**
 * Gets an access token using GIS
 */
async function getGoogleToken() {
    return new Promise((resolve, reject) => {
        try {
            tokenClient.callback = async (response) => {
                if (response.error !== undefined) {
                    reject(response);
                }
                resolve(response.access_token);
            };

            if (gapi.client.getToken() === null) {
                // Prompt the user to select a Google Account and ask for consent to share their data
                // with the developer of the application.
                tokenClient.requestAccessToken({ prompt: 'consent' });
            } else {
                // Skip display of account chooser and consent dialog for an existing session.
                tokenClient.requestAccessToken({ prompt: '' });
            }
        } catch (err) {
            console.error("Google Auth Error:", err);
            reject(err);
        }
    });
}

/**
 * Uploads a blob to Google Drive
 */
async function uploadToGoogleDrive(blob, filename) {
    try {
        const token = await getGoogleToken();

        const metadata = {
            name: filename,
            mimeType: blob.type,
            parents: [] // You can specify a folder ID here
        };

        const form = new FormData();
        form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
        form.append('file', blob);

        const response = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`
            },
            body: form
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error.message || "Failed to upload to Google Drive");
        }

        const result = await response.json();
        console.log("File uploaded to Google Drive successfully:", result);
        return result;
    } catch (error) {
        console.error("Google Drive Upload Error:", error);
        throw error;
    }
}

// Export functions to window
window.googleService = {
    uploadToGoogleDrive,
    getGoogleToken,
    loadGoogleLibraries
};
