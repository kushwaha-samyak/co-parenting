package storage

import (
	"archive/zip"
	"bytes"
	"strings"
	"unicode/utf16"
)

const (
	maxFileSize   = 10485760
	maxZipEntries = 5000
	wordType      = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
	excelType     = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
	oldWordType   = "application/msword"
	oldExcelType  = "application/vnd.ms-excel"
)

// acceptedTypes are the only content types a parent can upload.
var acceptedTypes = map[string]bool{
	"application/pdf": true, "image/png": true, "image/jpeg": true, "text/plain": true,
	wordType: true, excelType: true, oldWordType: true, oldExcelType: true,
}

func isOffice(contentType string) bool {
	return contentType == wordType || contentType == excelType || contentType == oldWordType || contentType == oldExcelType
}

// officeMatches checks the real bytes of a declared Word or Excel file. Files with
// macros are refused. Nothing is decompressed, so a compressed bomb cannot expand here.
func officeMatches(declared string, data []byte) bool {
	switch declared {
	case wordType:
		return openXMLHas(data, "word/")
	case excelType:
		return openXMLHas(data, "xl/")
	case oldWordType:
		return compoundHas(data, "WordDocument")
	case oldExcelType:
		return compoundHas(data, "Workbook") || compoundHas(data, "Book")
	}
	return false
}

func openXMLHas(data []byte, folder string) bool {
	// Counting directory headers first bounds what the zip reader allocates.
	if !bytes.HasPrefix(data, []byte("PK\x03\x04")) || bytes.Count(data, []byte("PK\x01\x02")) > maxZipEntries {
		return false
	}
	archive, err := zip.NewReader(bytes.NewReader(data), int64(len(data)))
	if err != nil {
		return false
	}
	types, content := false, false
	for _, entry := range archive.File {
		name := strings.ToLower(entry.Name)
		if strings.HasSuffix(name, "vbaproject.bin") {
			return false
		}
		types = types || name == "[content_types].xml"
		content = content || strings.HasPrefix(name, folder)
	}
	return types && content
}

// compoundHas looks for a stream name in the older binary Office container.
func compoundHas(data []byte, stream string) bool {
	return bytes.HasPrefix(data, []byte("\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1")) &&
		bytes.Contains(data, directoryName(stream)) &&
		!bytes.Contains(data, directoryName("_VBA_PROJECT"))
}

// directoryName encodes a whole, zero-terminated directory entry name.
func directoryName(name string) []byte {
	var out []byte
	for _, unit := range utf16.Encode([]rune(name + "\x00")) {
		out = append(out, byte(unit), byte(unit>>8))
	}
	return out
}
