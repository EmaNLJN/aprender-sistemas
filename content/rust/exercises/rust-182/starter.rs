fn llega(espera: &[i32], urgencia: i32) -> Vec<i32> {
    let mut guardia = espera.to_vec();
    guardia.push(urgencia);
    let mut lugar = guardia.len() - 1;
    todo!("que suba hasta donde le toca")
}