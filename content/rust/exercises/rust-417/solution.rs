fn suma_de_punteros(puntos: &[i64], cambios: &[(usize, i64)]) -> i64 {
    let jugadores = puntos.len();
    // torneo[jugadores + j] es el puntaje de j, y torneo[i] es el mayor de torneo[2 * i] y torneo[2 * i + 1].
    let mut torneo = vec![0; 2 * jugadores];
    torneo[jugadores..].copy_from_slice(puntos);
    for i in (1..jugadores).rev() {
        torneo[i] = torneo[2 * i].max(torneo[2 * i + 1]);
    }
    let mut suma = 0;
    for &(jugador, puntaje) in cambios {
        let mut lugar = jugadores + jugador;
        torneo[lugar] = puntaje;
        while lugar > 1 {
            lugar /= 2;
            torneo[lugar] = torneo[2 * lugar].max(torneo[2 * lugar + 1]);
        }
        suma += torneo[1];
    }
    suma
}
