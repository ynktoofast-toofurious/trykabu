// Concept preview: the guide's buttons.
import { billUrl, guestUrl, hostUrl, meUrl, planUrl, profile, saveProfile, signinUrl, signOut, signOutGuest, startOver } from './cloud.js';
import { sampleGuest, sampleParty } from './samples.js';

const acts = {
  plan: () => { signOut(); location.assign(planUrl()); },
  signin: () => { signOut(); location.assign(signinUrl()); },
  host: () => location.assign(hostUrl(sampleParty(true))),
  big: () => { signOutGuest(); location.assign(guestUrl(sampleParty(true))); },
  lowkey: () => { signOutGuest(); location.assign(guestUrl(sampleParty(true, false, 'lowkey'))); },
  polished: () => { signOutGuest(); location.assign(guestUrl(sampleParty(true, false, 'polished'))); },
  small: () => location.assign(guestUrl(sampleParty(false))),
  finale: () => { signOutGuest(); location.assign(guestUrl(sampleGuest(sampleParty(true)))); },
  back: () => { signOutGuest(); location.assign(guestUrl(sampleGuest(sampleParty(true), true))); },
  surprise: () => location.assign(billUrl(sampleParty(true, true))),
  me: () => { if (!profile()) saveProfile({ name: 'Sam', label: 'a pretend number' }); location.assign(meUrl()); },
  // This also clears real tables planned in this browser, so it asks first.
  reset: (b) => {
    if (!b.dataset.sure) { b.dataset.sure = 'yes'; b.textContent = 'Delete every table saved in this browser? Tap again.'; return; }
    startOver();
    delete b.dataset.sure;
    b.textContent = 'Cleared';
  },
};
document.querySelectorAll('[data-tour]').forEach((b) => b.addEventListener('click', () => acts[b.dataset.tour](b)));
