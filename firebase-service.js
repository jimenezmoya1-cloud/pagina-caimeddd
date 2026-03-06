// REPLACE with your Firebase Config from the Firebase Console
const firebaseConfig = {
    apiKey: "YOUR_API_KEY",
    authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
    projectId: "YOUR_PROJECT_ID",
    storageBucket: "YOUR_PROJECT_ID.appspot.com",
    messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
    appId: "YOUR_APP_ID"
};

const firebaseConfig = {
    apiKey: "YOUR_API_KEY",
    authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
    projectId: "YOUR_PROJECT_ID",
    storageBucket: "YOUR_PROJECT_ID.appspot.com",
    messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
    appId: "YOUR_APP_ID"
};

// Initialize Firebase (Assuming Firebase SDKs are loaded via script tags)
let db;
let storage;
try {
    firebase.initializeApp(firebaseConfig);
    db = firebase.firestore();
    storage = firebase.storage();
} catch (e) {
    console.error("Firebase initialization failed. Please check your config.", e);
}

/**
 * Uploads a PDF blob to Firebase Storage and returns the download URL.
 */
async function uploadCaimedPDF(blob, filename) {
    try {
        const storageRef = storage.ref();
        const pdfRef = storageRef.child(`reportes/${filename}`);
        await pdfRef.put(blob);
        const downloadURL = await pdfRef.getDownloadURL();
        return downloadURL;
    } catch (error) {
        console.error("Error uploading PDF:", error);
        throw error;
    }
}

/**
 * Saves a report to Firestore and returns the generated ID.
 */
async function saveCaimedReport(data) {
    try {
        const docRef = await db.collection("reportes").add({
            ...data,
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        return docRef.id;
    } catch (error) {
        console.error("Error saving report to cloud:", error);
        throw error;
    }
}

/**
 * Loads a report from Firestore by ID.
 */
async function loadCaimedReport(id) {
    try {
        const doc = await db.collection("reportes").doc(id).get();
        if (doc.exists) {
            return doc.data();
        } else {
            console.error("Report not found");
            return null;
        }
    } catch (error) {
        console.error("Error loading report:", error);
        throw error;
    }
}
