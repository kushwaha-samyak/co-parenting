package main

import (
	"fmt"
	"github.com/kushwaha-samyak/co-parenting/services/api/internal/hosted"
	"os"
)

func main() {
	spec, err := hosted.Specification("https://co-parenting-dev.tesserix.app")
	if err != nil {
		fmt.Fprintln(os.Stderr, "generate hosted OpenAPI")
		os.Exit(1)
	}
	fmt.Println(string(spec))
}
