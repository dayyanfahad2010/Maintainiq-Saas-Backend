import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
    userName :String,
    email :{
        required:true,
        unique: true,
        type: String
    },
    password:{
        required : true,
        type:String
    },
    role: {
        type:String,
        enum:[
            "super_admin",
            "admin",
            "technician"
        ],
    },
    // Every user belongs to exactly one organization (tenant), except the
    // platform-level super_admin, who oversees every organization and so
    // isn't scoped to any single one.
    organization: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Organization",
        default: null,
        required: function () {
            return this.role !== "super_admin";
        },
    },
    otp:{
        type:String,
        default:null
    },
    otpExpires:{
        type:Date,
        default:null
    }
},{
    timestamps:{createdAt:'created_at', updatedAt: false}
});


export const User = mongoose.model("User",userSchema);