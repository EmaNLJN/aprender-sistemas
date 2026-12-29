use std::thread;

fn resumen(ventas: Vec<i32>) -> String {
    let cuantas = ventas.len();
    let ayudante = thread::spawn(move || ventas.iter().sum::<i32>());
    format!("{cuantas} ventas, {} en total", ayudante.join().unwrap())
}