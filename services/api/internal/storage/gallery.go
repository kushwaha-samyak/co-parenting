package storage

import (
	"encoding/base64"
	"encoding/json"
	"strconv"
	"strings"

	"github.com/google/uuid"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/identity"
)

const defaultPageSize = 100

// Query selects and orders the gallery; zero values mean newest first, all kinds.
type Query struct {
	Cursor, Sort, Order, Kind, Search, Scope, FamilyID string
}

type sortKey struct{ expr, cast string }

// Expressions are fixed here so request text never reaches SQL.
var sortKeys = map[string]sortKey{
	"date": {`f.created_at`, `timestamptz`},
	"name": {`(lower(f.name) COLLATE "C")`, `text`},
	"size": {`f.size`, `bigint`},
	"kind": {`f.content_type`, `text`},
}

var kindFilters = map[string]string{
	"":         "",
	"all":      "",
	"image":    ` AND f.content_type LIKE 'image/%'`,
	"document": ` AND f.content_type IN ('application/pdf','text/plain')`,
}

type cursor struct {
	Sort  string `json:"s"`
	Order string `json:"o"`
	Value string `json:"v"`
	ID    string `json:"id"`
}

func (c cursor) encode() string {
	raw, _ := json.Marshal(c)
	return base64.RawURLEncoding.EncodeToString(raw)
}

func decodeCursor(text string) (c cursor, err error) {
	raw, err := base64.RawURLEncoding.DecodeString(text)
	if err != nil || json.Unmarshal(raw, &c) != nil {
		return c, identity.ErrInvalid
	}
	if _, err := uuid.Parse(c.ID); err != nil {
		return c, identity.ErrInvalid
	}
	return c, nil
}

// listSQL returns the visible-files query and its arguments for a validated Query.
func listSQL(q Query, groupID, userID string, limit int) (sql string, args []any, err error) {
	if q.Sort == "" {
		q.Sort = "date"
	}
	if q.Order == "" {
		q.Order = "desc"
	}
	key, known := sortKeys[q.Sort]
	filter, kindOK := kindFilters[q.Kind]
	search := strings.TrimSpace(q.Search)
	if !known || !kindOK || (q.Order != "asc" && q.Order != "desc") || len([]rune(search)) > 100 {
		return "", nil, identity.ErrInvalid
	}
	args = []any{limit, groupID, userID}
	where := ` WHERE ` + visible + filter
	if q.Scope != "" && q.Scope != "personal" || q.Scope != "" && q.FamilyID != "" {
		return "", nil, identity.ErrInvalid
	}
	if q.Scope == "personal" {
		where += ` AND src.kind<>'family_setup'`
	}
	if q.FamilyID != "" {
		if _, e := uuid.Parse(q.FamilyID); e != nil {
			return "", nil, identity.ErrInvalid
		}
		where += ` AND (f.group_id=$2::uuid OR s.file_id IS NOT NULL)`
	}
	if search != "" {
		args = append(args, search)
		where += ` AND position(lower($` + strconv.Itoa(len(args)) + `) in lower(f.name)) > 0`
	}
	cmp := ">"
	if q.Order == "desc" {
		cmp = "<"
	}
	if q.Cursor != "" {
		c, err := decodeCursor(q.Cursor)
		if err != nil || c.Sort != q.Sort || c.Order != q.Order {
			return "", nil, identity.ErrInvalid
		}
		args = append(args, c.Value, c.ID)
		n := len(args)
		where += ` AND (` + key.expr + `, f.id) ` + cmp + ` ($` + strconv.Itoa(n-1) + `::` + key.cast + `, $` + strconv.Itoa(n) + `::uuid)`
	}
	sql = `SELECT ` + accessColumns + `, ` + key.expr + `::text FROM storage.files f ` + accessJoin + where +
		` ORDER BY ` + key.expr + ` ` + q.Order + `, f.id ` + q.Order + ` LIMIT $1`
	return sql, args, nil
}
