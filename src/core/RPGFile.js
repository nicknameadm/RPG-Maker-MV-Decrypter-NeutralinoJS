/**
 * Author: Peter Dragicevic [peter@petschko.org]
 * Authors-Website: http://petschko.org/
 * Date: 01.04.2017
 * Time: 14:37
 */

/**
 * Creates a new instance of the RPGFile Object
 *
 * @param {File} file - File-Object
 * @param {undefined|string|null} blobUrl - Blob-URL if set else null
 * @constructor - RPGFile
 */
export function RPGFile(file, blobUrl) {
	if(typeof blobUrl === 'undefined')
		blobUrl = null;

	this.file = file;
	this.fullName = this.file.name;
	this.name = null;
	this.extension = null;
	this.blob = null;
	this.fileUrl = blobUrl;
	this.content = null;

	/**
	 * Splits the FullName into name & file ext
	 */
	RPGFile.prototype.splitFileName = function() {
		var pointPos = this.fullName.lastIndexOf('.');

		if(pointPos < 1 || (pointPos + 1) === this.fullName.length) {
			this.name = this.fullName;
			return;
		}

		this.extension = this.fullName.substr(pointPos + 1);
		this.name = this.fullName.substr(0, pointPos);
	};
	this.splitFileName();

	/**
	 * Shows if the current file is an encrypted image
	 * @returns {boolean} - true if its an encrypted image
	 */
	RPGFile.prototype.isEncryptedImg = function() {
		return (this.extension.toLowerCase() === 'rpgmvp' || this.extension.toLowerCase() === 'png_');
	};
}

/**
 * Converts the current extension to an other extension
 *
 * @param {boolean} toNormal - Converts the current extension to a normal extension
 */
RPGFile.prototype.convertExtension = function(toNormal) {
	if(toNormal) {
		switch(this.extension.toLocaleLowerCase()) {
			case 'rpgmvp':
			case 'png_':
				this.extension = 'png';
				break;
			case 'rpgmvm':
			case 'm4a_':
				this.extension = 'm4a';
				break;
			case 'rpgmvo':
			case 'ogg_':
				this.extension = 'ogg';
		}
	} else {
		switch(this.extension.toLocaleLowerCase()) {
			case 'png':
				this.extension = this.rpgMakerMz ? 'png_' : 'rpgmvp';
				break;
			case 'm4a':
				this.extension = this.rpgMakerMz ? 'm4a_' : 'rpgmvm';
				break;
			case 'ogg':
				this.extension = this.rpgMakerMz ? 'ogg_' : 'rpgmvo';
		}
	}
};

/**
 * Creates the BLOB-URL for this File
 *
 * @param {boolean} toNormal - If the File is changed back to normal (used for the MIME-Type)
 */
RPGFile.prototype.createBlobUrl = function(toNormal) {
	this.blob = new Blob([this.content], {type: this.getMimeType(toNormal)});
	this.blob.type = this.getMimeType();
	this.fileUrl = window.URL.createObjectURL(this.blob);
};

/**
 * Return the MIME-Type of the File (Empty if not known)
 *
 * @param {boolean} toNormal -  If the File is changed back to normal
 * @returns {string} - Mime-Type
 */
RPGFile.prototype.getMimeType = function(toNormal) {
	if(toNormal) {
		switch(this.extension.toLocaleLowerCase()) {
			case 'png':
			case 'rpgmvp':
			case 'png_':
				return 'image/png';
			case 'm4a':
			case 'rpgmvm':
			case 'm4a_':
				return 'audio/m4a';
			case 'ogg':
			case 'rpgmvo':
			case 'ogg_':
				return 'audio/ogg';
			default:
				return '';
		}
	}

	return '';
};

RPGFile.prototype.rpgMakerMz = false;
RPGFile.typeMV = 1;
RPGFile.typeMZ = 2;
