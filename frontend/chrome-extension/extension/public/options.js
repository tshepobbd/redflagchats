// Hardcoded sign in state (for testing)
let isSignedIn = false;

// DOM elements
const signInButton = document.getElementById('signInButton');
const signOutButton = document.getElementById('signOutButton');
const signedOutState = document.getElementById('signedOutState');
const signedInState = document.getElementById('signedInState');
const feedbackForm = document.getElementById('feedbackForm');
const successMessage = document.getElementById('successMessage');

// Sign in handler (hardcoded)
signInButton.addEventListener('click', () => {
  // Hardcoded sign in - just toggle state
  isSignedIn = true;
  updateUI();
  console.log('Signed in with Google (hardcoded)');
});

// Sign out handler
signOutButton.addEventListener('click', () => {
  isSignedIn = false;
  updateUI();
  console.log('Signed out');
});

// Update UI based on sign in state
function updateUI() {
  if (isSignedIn) {
    signedOutState.classList.add('hidden');
    signedInState.classList.remove('hidden');
  } else {
    signedOutState.classList.remove('hidden');
    signedInState.classList.add('hidden');
  }
}

// Form submission handler
feedbackForm.addEventListener('submit', (e) => {
  e.preventDefault();
  
  const hearAboutUs = document.getElementById('hearAboutUs').value;
  
  if (!hearAboutUs) {
    alert('Please select where you heard about us');
    return;
  }
  
  // Save to Chrome storage (or just log for now)
  chrome.storage.sync.set(
    { hearAboutUs: hearAboutUs },
    () => {
      console.log('Saved:', hearAboutUs);
      
      // Show success message
      successMessage.classList.remove('hidden');
      setTimeout(() => {
        successMessage.classList.add('hidden');
      }, 3000);
    }
  );
});

// Load saved preferences on page load
chrome.storage.sync.get(['hearAboutUs'], (result) => {
  if (result.hearAboutUs) {
    document.getElementById('hearAboutUs').value = result.hearAboutUs;
  }
});

// Initialize UI
updateUI();

