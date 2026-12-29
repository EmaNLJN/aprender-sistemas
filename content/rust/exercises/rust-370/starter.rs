use std::num::ParseIntError;

fn suma_de_notas(notas: &str) -> Result<i32, ParseIntError> {
    let mut suma = 0;
    for nota in notas.split(',') {
        let valor: i32 = nota.trim().parse().unwrap();
        suma = suma + valor;
    }
    Ok(suma)
}