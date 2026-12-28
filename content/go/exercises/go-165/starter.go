package main

func Empacar(cosas []string) int {
    valija := []string{}
    for _, cosa := range cosas {
        if cosa != "paraguas" {
            append(valija, cosa)
        }
    }
    return len(valija)
}