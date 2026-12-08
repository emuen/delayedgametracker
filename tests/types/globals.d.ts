/* Names the page gets from outside its own scripts, for the type check (tests/types.js).
   Keep this short: a name belongs here only if no page script declares it. */
declare var THREE: any;        // three.js r128, loaded from cdnjs by main.js
declare var firebase: any;     // Firebase, loaded by chat.js when the chat first opens
declare var DriveCore: any;    // drivecore.js sets window.DriveCore
interface Window {
  DriveCore: any; Chart2D: any; Chart3D: any; THREE: any; Sentry: any; firebase: any;
  dbDoink: any; webkitAudioContext: any;
}
interface Element { _dismiss?: () => void; }
