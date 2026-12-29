package main

func Hashtag(frase string) string {
    hashtag := "#"
    for _, palabra := range strings.Fields(frase) {
        letras := []rune(palabra)
        hashtag = hashtag + strings.ToUpper(string(letras[:1])) + string(letras[1:])
    }
    return hashtag
}