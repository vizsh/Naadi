// What NAADI says when something stops: a panel, the 3D view, a page, the network.
const en = {
  fail: {
    panel: 'This panel stopped. The rest of NAADI still works.',
    retry: 'Retry',
    lost3d: 'The 3D view stopped: the phone needed the memory back.',
    reload3d: 'Reload 3D',
    pageH: 'Something stopped on this page',
    pageP: 'Your decisions and the log are kept on this device. Try again, or go back to the shed floor.',
    tryAgain: 'Try again', toFloor: 'Go to the shed floor',
    notFoundH: 'No such page',
    notFoundP: 'The link may be old. Everything NAADI shows starts from the shed floor.',
    loading: 'Reading the cards…',
    load3d: 'Load the 3D shed',
    still: 'A still of the shed. The 3D view is off to save data on this phone.',
    phoneGone: 'The phone stopped sending. Its last cards are kept; open the Live Lab on the phone to carry on.',
    offlineAnswer: 'No connection, so this is the answer NAADI keeps on the device.',
    no3d: 'This view needs WebGL, which this browser has turned off. The spectrum and numbers beside it carry the same result.',
    saveAll: 'Save NAADI for offline',
    savingAll: (n: number, total: number) => `Saving for offline · ${n} of ${total} pages`,
    savedAll: 'All of NAADI is saved on this device',
    shedLabel: 'The shed in 3D', kbdShed: 'Arrow keys move the view. The buttons beside it change the camera.',
    benchLabel: 'The repair bench in 3D', kbdBench: 'Arrow keys move the view. The step buttons walk the repair.',
  },
};
export type FailText = typeof en;

// Hindi and Marathi are in ./fail.hi.ts and ./fail.mr.ts, loaded only when chosen
export const FAIL = { en };
