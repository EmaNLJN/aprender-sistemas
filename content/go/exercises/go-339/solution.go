package main

func EsPublicidad(asunto string) bool {
    return strings.Contains(strings.ToLower(asunto), "gratis")
}