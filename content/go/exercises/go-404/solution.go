package main

type paso struct {
	accion, letra byte
}

func textoFinal(teclas string) string {
	texto := []byte{}
	hechos, deshechos := []paso{}, []paso{}
	for i := 0; i < len(teclas); i++ {
		switch tecla := teclas[i]; tecla {
		case '<':
			if len(hechos) == 0 {
				continue
			}
			ultimo := hechos[len(hechos)-1]
			hechos = hechos[:len(hechos)-1]
			deshechos = append(deshechos, ultimo)
			if ultimo.accion == '+' {
				texto = texto[:len(texto)-1]
			} else {
				texto = append(texto, ultimo.letra)
			}
		case '>':
			if len(deshechos) == 0 {
				continue
			}
			ultimo := deshechos[len(deshechos)-1]
			deshechos = deshechos[:len(deshechos)-1]
			hechos = append(hechos, ultimo)
			if ultimo.accion == '+' {
				texto = append(texto, ultimo.letra)
			} else {
				texto = texto[:len(texto)-1]
			}
		case '-':
			if len(texto) == 0 {
				continue
			}
			hechos = append(hechos, paso{'-', texto[len(texto)-1]})
			texto = texto[:len(texto)-1]
			deshechos = deshechos[:0]
		default:
			texto = append(texto, tecla)
			hechos = append(hechos, paso{'+', tecla})
			deshechos = deshechos[:0]
		}
	}
	return string(texto)
}
