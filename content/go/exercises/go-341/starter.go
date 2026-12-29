package main

func Hashtag(frase string) string {
    return "#" + strings.Join(strings.Fields(frase), "")
}