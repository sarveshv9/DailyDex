
const songData = [
  { id: 1, title: 'Title Screen', file: 'Title Screen.mp3' },
  { id: 2, title: 'Route 1', file: 'Route 1.mp3' },
  { id: 3, title: 'Opening Movie', file: 'Opening Movie.mp3' },
  { id: 4, title: 'Pallet Town', file: 'Pallet Town.mp3' },
  { id: 5, title: 'Pokemon Center', file: 'Pokemon Center.mp3' },
  { id: 6, title: 'Pokemon Gym', file: 'Pokemon Gym.mp3' },
  { id: 7, title: 'Viridian City', file: 'Viridian City.mp3' },
  { id: 8, title: 'Victory Road', file: 'Victory Road.mp3' },
  { id: 9, title: 'Ending Theme', file: 'Ending Theme.mp3' },
  { id: 10, title: 'Littleroot Town', file: 'LittlerootTown.mp3' }
];

export const SONG_LIST = songData.map((song) => {

  try {
    let audioFile;
    
    switch (song.id) {
      case 1:
        audioFile = require('../assets/audio/Title Screen.mp3');
        break;
      case 2:
        audioFile = require('../assets/audio/Route 1.mp3');
        break;
      case 3:
        audioFile = require('../assets/audio/Opening Movie.mp3');
        break;
      case 4:
        audioFile = require('../assets/audio/Pallet Town.mp3');
        break;
      case 5:
        audioFile = require('../assets/audio/Pokemon Center.mp3');
        break;
      case 6:
        audioFile = require('../assets/audio/Pokemon Gym.mp3');
        break;
      case 7:
        audioFile = require('../assets/audio/Viridian City.mp3');
        break;
      case 8:
        audioFile = require('../assets/audio/Victory Road.mp3');
        break;
      case 9:
        audioFile = require('../assets/audio/Ending Theme.mp3');
        break;
      case 10:
        audioFile = require('../assets/audio/LittlerootTown.mp3');
        break;  
      default:
        audioFile = require('../assets/audio/Title Screen.mp3');
    }
    
    return { ...song, file: audioFile };

  } catch (error) {
    console.error(`❌ Failed to load module for song ${song.id}: ${song.title}`, error);
    return { ...song, file: require('../assets/audio/Title Screen.mp3') };
  }
});