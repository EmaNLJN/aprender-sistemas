fn pasajeros(suben: i32, bajan: i32) -> i32 {
    let abordo = 10;
    abordo = abordo + suben;
    abordo = abordo - bajan;
    abordo
}