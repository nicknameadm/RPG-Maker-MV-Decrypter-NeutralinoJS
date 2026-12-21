/**
 * Author: Peter Dragicevic [peter@petschko.org]
 * Authors-Website: http://petschko.org/
 * Date: 14.07.2017
 * Time: 22:06
 */

/**
 * Creates a new ZIP Object
 *
 * @constructor - ZIP
 */
function ZIP() {
	this.files = [];
}

/**
 * Removes all references from the ZIP-Object
 */
ZIP.prototype.dispose = function() {
	for(var i = 0; i < this.files.length; i++) {
		this.files[i].dispose();
	}

	// Remove all Files from the List
	this.files = [];
};

/**
 * Adds a new File to the ZIP-File
 *
 * @param {RPGFile} rpgFile - RPG-File to add
 */
ZIP.prototype.addFile = function(rpgFile) {
	this.files.push(rpgFile);
};

/**
 * Turns all Files into a ZIP-File and Download it
 */
ZIP.prototype.save = function() {
	if(this.files.length < 1)
		return;

	var jsZip = new JSZip();

	// Add all Files to the ZIP
	var addedFiles = 0;
	for(var i = 0; i < this.files.length; i++) {
		if(this.files[i].content !== null) {
			jsZip.file(this.files[i].name + '.' + this.files[i].extension, this.files[i].content);
			addedFiles++;
		}
	}

	// Download ZIP
	if(addedFiles > 0) {
		jsZip.generateAsync({type: 'blob'}).then(async function(blob) {
			if (window.Neutralino) {
				let destination = null;
				try {
					destination = await Neutralino.os.showSaveDialog('Save ZIP archive', {
						defaultPath: 'RPG-Files.zip',
						filters: [{ name: 'ZIP archive', extensions: ['zip'] }]
					});
					if (destination) {
						const partialPath = destination + '.incomplete';
						await Neutralino.filesystem.writeBinaryFile(partialPath, new ArrayBuffer(0));
						const chunkSize = 1024 * 1024;
						for (let offset = 0; offset < blob.size; offset += chunkSize) {
							const buffer = await blob.slice(offset, offset + chunkSize).arrayBuffer();
							await Neutralino.filesystem.appendBinaryFile(partialPath, buffer);
						}
						await Neutralino.filesystem.move(partialPath, destination);
					}
				} catch (error) {
					try {
						const partialPath = destination && destination + '.incomplete';
						if (partialPath) await Neutralino.filesystem.remove(partialPath);
					} catch (cleanupError) {
						console.error('Unable to remove incomplete ZIP archive:', cleanupError);
					}
					console.error('Unable to save ZIP archive:', error);
				}
			} else {
				saveAs(blob, 'RPG-Files.zip');
			}
			blob = null;
		});
	} else
		alert('Can\'t offer ZIP-Download. ZIP would be empty...');
};
