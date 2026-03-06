/**
 * Microsoft Service for CAIMED Score
 * Handles authentication and OneDrive uploads.
 */

const msalConfig = {
    auth: {
        clientId: "YOUR_MICROSOFT_CLIENT_ID", // TODO: Replace with real Client ID
        authority: "https://login.microsoftonline.com/common",
        redirectUri: window.location.origin
    },
    cache: {
        cacheLocation: "sessionStorage",
        storeAuthStateInCookie: false,
    }
};

const loginRequest = {
    scopes: ["User.Read", "Files.ReadWrite"]
};

const msalInstance = new msal.PublicClientApplication(msalConfig);

/**
 * Handles login and returns access token
 */
async function getMicrosoftToken() {
    try {
        const accounts = msalInstance.getAllAccounts();
        let response;

        if (accounts.length > 0) {
            // Try to get token silently
            response = await msalInstance.acquireTokenSilent({
                ...loginRequest,
                account: accounts[0]
            });
        } else {
            // Need to login
            response = await msalInstance.loginPopup(loginRequest);
        }

        return response.accessToken;
    } catch (error) {
        console.error("Microsoft Auth Error:", error);
        throw error;
    }
}

/**
 * Uploads a blob to OneDrive
 */
async function uploadToOneDrive(blob, filename) {
    try {
        const token = await getMicrosoftToken();

        // Use Microsoft Graph API to upload
        // Simple upload for files < 4MB
        const url = `https://graph.microsoft.com/v1.0/me/drive/root:/CAIMED_Reportes/${filename}:/content`;

        const response = await fetch(url, {
            method: 'PUT',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': blob.type
            },
            body: blob
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error.message || "Failed to upload to OneDrive");
        }

        const result = await response.json();
        console.log("File uploaded to OneDrive successfully:", result);
        return result;
    } catch (error) {
        console.error("OneDrive Upload Error:", error);
        throw error;
    }
}

// Export functions to window for use in script tags
window.microsoftService = {
    uploadToOneDrive,
    getMicrosoftToken
};
