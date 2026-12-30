package main

func dondeSeJuntan(siguiente []int, una int, otra int) int {
	esDeLaPrimera := make([]bool, len(siguiente))
	for eslabon := una; eslabon != 0; eslabon = siguiente[eslabon] {
		esDeLaPrimera[eslabon] = true
	}
	eslabon := otra
	for eslabon != 0 && !esDeLaPrimera[eslabon] {
		eslabon = siguiente[eslabon]
	}
	return eslabon
}
