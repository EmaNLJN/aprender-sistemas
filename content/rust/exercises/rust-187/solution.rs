fn pisos(llegadas: &[i32]) -> i32 {
    let mut arbol: Vec<i32> = Vec::new();
    let mut mas_hondo = 0;
    for i in 0..llegadas.len() {
        let mut lugar = 0;
        let mut piso = 1;
        while lugar < arbol.len() && arbol[lugar] != 0 {
            if llegadas[i] < arbol[lugar] {
                lugar = 2 * lugar + 1;
            } else {
                lugar = 2 * lugar + 2;
            }
            piso = piso + 1;
        }
        while arbol.len() <= lugar {
            arbol.push(0);
        }
        arbol[lugar] = llegadas[i];
        if piso > mas_hondo {
            mas_hondo = piso;
        }
    }
    mas_hondo
}