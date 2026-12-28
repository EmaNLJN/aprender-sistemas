fn lineas_por_estacion(tiradas: &[bool]) -> Vec<i32> {
    let mut estaciones: Vec<i32> = Vec::new();
    let mut lineas = 1;
    for i in 0..tiradas.len() {
        if tiradas[i] {
            lineas = lineas + 1;
        } else {
            estaciones.push(lineas);
            lineas = 1;
        }
    }
    estaciones
}