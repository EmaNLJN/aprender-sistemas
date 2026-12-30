package main

func renglonDeArriba(teclas string, ancho int, alto int) string {
	pantalla := [][]byte{{}}
	for i := 0; i < len(teclas); i++ {
		tecla := teclas[i]
		ultimo := len(pantalla) - 1
		switch {
		case tecla == '<':
			if len(pantalla[ultimo]) > 0 {
				pantalla[ultimo] = pantalla[ultimo][:len(pantalla[ultimo])-1]
			}
		case tecla != '/' && len(pantalla[ultimo]) < ancho:
			pantalla[ultimo] = append(pantalla[ultimo], tecla)
		default:
			nuevo := []byte{}
			if tecla != '/' {
				nuevo = append(nuevo, tecla)
			}
			pantalla = append(pantalla, nuevo)
			if len(pantalla) > alto {
				pantalla = pantalla[1:]
			}
		}
	}
	return string(pantalla[0])
}
