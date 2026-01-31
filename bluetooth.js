// State for RPM calculation
let lastCrankRevs = 0;
let lastCrankTime = 0;
let firstDataPoint = true;

document.getElementById("connect-btn").onclick = async () => {
  try {
    const device = await navigator.bluetooth.requestDevice({
      filters: [{ services: [0x1818] }] // Cycling Power
    });

    const server = await device.gatt.connect();
    const service = await server.getPrimaryService(0x1818);
    
    // Cycling Power Measurement (0x2A63)
    const characteristic = await service.getCharacteristic(0x2A63);
    await characteristic.startNotifications();
    
    characteristic.addEventListener('characteristicvaluechanged', handleBikeData);

    alert("KICKR CONNECTED! START PEDALING.");
    document.getElementById("connect-btn").innerText = "CONNECTED";
    document.getElementById("connect-btn").style.borderColor = "#00ff00";
    
  } catch (error) {
    console.error(error);
    alert("Connection Failed: " + error.message);
  }
};

function handleBikeData(event) {
  const data = event.target.value;
  let index = 2; // Skip flags initially

  // Read Power (sint16)
  const power = data.getInt16(index, true);
  index += 2;

  // READ FLAGS to find Cadence
  const flags = data.getUint16(0, true);
  
  // Bit 0: Pedal Power Balance (if 1, skip 1 byte) - unlikely on basic KICKR Core
  // We assume standard KICKR packet structure for simplicity here, 
  // but let's check for the Crank Data Flag (Bit 5)
  
  let cadence = 0;

  // We need to skip optional fields to get to Crank Data
  if (flags & 1) index += 1; // Pedal Balance
  if (flags & 4) index += 2; // Accumulated Torque

  // Check Bit 5: Crank Revolution Data Present
  if (flags & (1 << 5)) {
    const cumulativeRevs = data.getUint16(index, true);
    index += 2;
    const lastEventTime = data.getUint16(index, true); // 1/1024 seconds
    index += 2;

    if (!firstDataPoint) {
      let dRevs = cumulativeRevs - lastCrankRevs;
      let dTime = lastEventTime - lastCrankTime;
      
      // Handle rollover (uint16 maxes at 65535)
      if (dRevs < 0) dRevs += 65536;
      if (dTime < 0) dTime += 65536;

      if (dTime > 0 && dRevs > 0) {
        // RPM = (dRevs) * (60 seconds) / (dTime / 1024)
        cadence = Math.round((dRevs * 61440) / dTime);
      }
    }

    lastCrankRevs = cumulativeRevs;
    lastCrankTime = lastEventTime;
    firstDataPoint = false;
  }

  // Send to Game
  if(window.updateGameData) {
    window.updateGameData(power, cadence);
  }
}
