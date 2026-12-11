package main

import (
	"fmt"
	"os"
	"strconv"
)

func main() {
	if len(os.Args) != 2 {
		fmt.Fprintln(os.Stderr, "usage: specgen openapi.yaml")
		os.Exit(1)
	}
	content, err := os.ReadFile(os.Args[1])
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	fmt.Printf("// Code generated from api/openapi.yaml. DO NOT EDIT.\npackage contract\n\nconst Specification = %s\n", strconv.Quote(string(content)))
}
